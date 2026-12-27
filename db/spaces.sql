-- Spaces: everyone gets a private one, and whoever's space it is chooses who joins. Also blocking, reporting and closing accounts.
-- Run after schema.sql, setups.sql and owner.sql.
alter table purple_sector.accounts add column closed boolean not null default false,
  add column join_fails int not null default 0, add column join_at timestamptz;
-- moving to another space takes your sign-in and setups with you
alter table purple_sector.accounts drop constraint accounts_team_id_driver_fkey,
  add constraint accounts_team_id_driver_fkey foreign key (team_id, driver) references purple_sector.members (team_id, driver) on update cascade on delete cascade;
alter table purple_sector.teams add column host uuid references purple_sector.accounts (id) on delete set null;

-- One code at a time for each space. It lets in one person and stops after 7 days. Only a scrambled copy is kept.
create table purple_sector.invites (
  team_id uuid primary key references purple_sector.teams (id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null
);
create table purple_sector.blocks (
  account_id uuid not null references purple_sector.accounts (id) on delete cascade,
  blocked_id uuid not null references purple_sector.accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, blocked_id), check (account_id <> blocked_id)
);
create index blocks_blocked on purple_sector.blocks (blocked_id);
create table purple_sector.reports (
  id uuid primary key default gen_random_uuid(),
  by_account uuid references purple_sector.accounts (id) on delete cascade,
  about_account uuid references purple_sector.accounts (id) on delete cascade,
  about_name text not null check (length(about_name) <= 60),
  reason text not null check (reason in ('Mean or threatening', 'Sexual or violent', 'Shares private information', 'Cheating or fake laps', 'Something else')),
  note text not null default '' check (length(note) <= 300),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index reports_by on purple_sector.reports (by_account, created_at);
create index reports_about on purple_sector.reports (about_account);
alter table purple_sector.invites enable row level security;
alter table purple_sector.blocks enable row level security;
alter table purple_sector.reports enable row level security;
revoke all on purple_sector.invites, purple_sector.blocks, purple_sector.reports from public, anon, authenticated;

-- ---- helpers, not reachable from outside
-- Whoever's space it is. If their account is gone, it passes to whoever has been signed up the longest.
create function purple_sector.host_of(t uuid) returns uuid language sql stable set search_path to '' as $$
  select a.id from purple_sector.accounts a join purple_sector.teams s on s.id = a.team_id
  where a.team_id = t and not a.closed order by a.id is not distinct from s.host desc, a.owner desc, a.created_at, a.id limit 1 $$;

-- Drivers in this space who blocked the person asking, or who they blocked. Neither sees the other.
create function purple_sector.hidden(p_code text, t uuid) returns text[] language sql stable set search_path to '' as $$
  select coalesce(array_agg(o.driver), '{}') from purple_sector.session_for(p_code) s
    join purple_sector.blocks b on s.account_id in (b.account_id, b.blocked_id)
    join purple_sector.accounts o on o.id = case when b.account_id = s.account_id then b.blocked_id else b.account_id end
  where o.team_id = t $$;

create function purple_sector.new_space(p_account uuid, p_name text) returns uuid language sql set search_path to '' as $$
  insert into purple_sector.teams (name, code_hash, host)
  values (left(p_name, 30), purple_sector.sha(encode(extensions.gen_random_bytes(32), 'hex')), p_account) returning id $$;

-- An empty space goes away, with anything left in it.
create function purple_sector.tidy(t uuid) returns void language sql set search_path to '' as $$
  delete from purple_sector.teams s where s.id = t and not s.front_door and not exists (select 1 from purple_sector.members where team_id = t) $$;

-- Takes a driver, their laps, setups and profile to another space. Changes nothing unless all of it fits.
create function purple_sector.move_to(p_account uuid, p_to uuid) returns text language plpgsql set search_path to '' as $$
declare a purple_sector.accounts; solo boolean; ids uuid[];
begin
  select * into a from purple_sector.accounts where id = p_account;
  perform 1 from purple_sector.teams where id in (a.team_id, p_to) order by id for update;
  select * into a from purple_sector.accounts where id = p_account for update;
  if a.team_id is null or a.team_id = p_to or not exists (select 1 from purple_sector.teams where id = p_to) then return 'gone'; end if;
  solo := (select count(*) from purple_sector.members where team_id = a.team_id) = 1;
  select coalesce(array_agg(id), '{}') into ids from purple_sector.laps where team_id = a.team_id and (solo or driver = a.driver
    -- another name used on the same PC, unless it's somebody else in this space
    or device in (select device from purple_sector.laps where team_id = a.team_id and driver = a.driver) and driver not in (select driver from purple_sector.members where team_id = a.team_id));
  if exists (select 1 from (select a.driver d union select driver from purple_sector.laps where id = any (ids)) x
      join (select driver d from purple_sector.members where team_id = p_to union select driver from purple_sector.laps where team_id = p_to) y on lower(x.d) = lower(y.d)) then return 'name'; end if;
  if exists (select 1 from purple_sector.laps x join purple_sector.laps y on y.team_id = p_to and (x.device, x.game, x.track, x.car) = (y.device, y.game, y.track, y.car)
      where x.id = any (ids)) then return 'same pc'; end if;
  if (select count(*) from purple_sector.members where team_id = p_to) >= 20
    or (select count(*) from purple_sector.laps where team_id = p_to or id = any (ids)) > 800
    or (select coalesce(sum(octet_length(data)), 0) from purple_sector.laps where team_id = p_to or id = any (ids)) > 100000000
    or (select count(*) from purple_sector.setups where team_id = p_to or team_id = a.team_id and driver = a.driver) > 500 then return 'full'; end if;
  update purple_sector.laps set team_id = p_to where id = any (ids);
  delete from purple_sector.live where team_id = a.team_id and driver = a.driver;
  delete from purple_sector.calls where team_id = a.team_id and a.driver in (from_driver, to_driver);
  update purple_sector.members set team_id = p_to where team_id = a.team_id and driver = a.driver;
  perform purple_sector.tidy(a.team_id);
  return 'ok';
end $$;

-- ---- what the app calls
-- Makes a new code for your own space. The old one stops working.
create function public.ps_space_invite(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; c text := left(purple_sector.new_recovery(), 9); e timestamptz := now() + interval '7 days';
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  if a.team_id is null or purple_sector.host_of(a.team_id) <> a.id then return jsonb_build_object('status', 'not yours'); end if;
  insert into purple_sector.invites values (a.team_id, purple_sector.recovery_hash(c), e)
    on conflict (team_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return jsonb_build_object('status', 'ok', 'code', c, 'expires_at', e);
end $$;

-- First says whose space it is. Only p_go moves you in.
create function public.ps_space_join(p_token text, p_code text, p_go boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; h purple_sector.accounts; i purple_sector.invites; r text;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id for update;
  if a.team_id is null then return jsonb_build_object('status', 'waiting'); end if;
  if a.join_at < now() - interval '1 hour' then update purple_sector.accounts set join_fails = 0, join_at = null where id = a.id; a.join_fails := 0; end if;
  if a.join_fails >= 10 then return jsonb_build_object('status', 'slow'); end if;
  select * into i from purple_sector.invites where code_hash = purple_sector.recovery_hash(p_code) and expires_at > now() for update;
  if i.team_id is not null then select * into h from purple_sector.accounts where id = purple_sector.host_of(i.team_id); end if;
  if h.id is null or exists (select 1 from purple_sector.blocks where (account_id, blocked_id) in ((h.id, a.id), (a.id, h.id))) then
    update purple_sector.accounts set join_fails = join_fails + 1, join_at = coalesce(join_at, now()) where id = a.id;
    return jsonb_build_object('status', 'wrong');
  end if;
  if i.team_id = a.team_id then return jsonb_build_object('status', 'already'); end if;
  if a.owner then return jsonb_build_object('status', 'owner'); end if;
  if purple_sector.host_of(a.team_id) = a.id and (select count(*) from purple_sector.members where team_id = a.team_id) > 1 then return jsonb_build_object('status', 'have people'); end if;
  if not p_go then return jsonb_build_object('status', 'ask', 'host', h.name, 'people', (select count(*) from purple_sector.members where team_id = i.team_id)); end if;
  r := purple_sector.move_to(a.id, i.team_id);
  if r = 'ok' then delete from purple_sector.invites where team_id = i.team_id; end if;
  return jsonb_build_object('status', r, 'host', h.name);
end $$;

-- Back to a private space of your own, with your laps, setups and profile.
create function public.ps_space_leave(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; n uuid; r text;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  if a.team_id is null or purple_sector.host_of(a.team_id) = a.id then return jsonb_build_object('status', 'yours'); end if;
  n := purple_sector.new_space(a.id, a.name); r := purple_sector.move_to(a.id, n);
  if r <> 'ok' then perform purple_sector.tidy(n); end if;
  return jsonb_build_object('status', r);
end $$;

-- Whoever's space it is can take someone out. That person keeps everything of theirs, in a space of their own.
create function public.ps_space_remove(p_token text, p_driver text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; a purple_sector.accounts; n uuid; r text;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into me from purple_sector.accounts where id = s.account_id;
  if me.team_id is null or purple_sector.host_of(me.team_id) <> me.id then return jsonb_build_object('status', 'not yours'); end if;
  select * into a from purple_sector.accounts where team_id = me.team_id and driver = p_driver and id <> me.id;
  if a.id is null then return jsonb_build_object('status', 'gone'); end if;
  n := purple_sector.new_space(a.id, a.name); r := purple_sector.move_to(a.id, n);
  if r <> 'ok' then perform purple_sector.tidy(n); end if;
  return jsonb_build_object('status', r);
end $$;

-- Block a driver in your space, or undo a block with their p_id. In your own space it takes them out too.
create function public.ps_block(p_token text, p_driver text default null, p_id uuid default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; a purple_sector.accounts;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  if p_id is not null then
    delete from purple_sector.blocks where account_id = s.account_id and blocked_id = p_id;
    return jsonb_build_object('status', 'ok');
  end if;
  select * into me from purple_sector.accounts where id = s.account_id;
  select * into a from purple_sector.accounts where team_id = me.team_id and driver = p_driver and id <> me.id;
  if a.id is null then return jsonb_build_object('status', 'gone'); end if;
  insert into purple_sector.blocks (account_id, blocked_id) values (me.id, a.id) on conflict do nothing;
  delete from purple_sector.calls where team_id = me.team_id and (from_driver, to_driver) in ((me.driver, a.driver), (a.driver, me.driver));
  if purple_sector.host_of(me.team_id) = me.id then return public.ps_space_remove(p_token, p_driver); end if;
  return jsonb_build_object('status', 'ok');
end $$;

-- Goes to the owner page. The person isn't told.
create function public.ps_report(p_token text, p_driver text, p_reason text, p_note text default '') returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; a purple_sector.accounts; m purple_sector.members;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into me from purple_sector.accounts where id = s.account_id for update;
  if (select count(*) from purple_sector.reports where by_account = me.id and created_at > now() - interval '1 day') >= 10 then return jsonb_build_object('status', 'slow'); end if;
  select * into m from purple_sector.members where team_id = me.team_id and driver = p_driver and driver <> me.driver;
  if m.driver is null then return jsonb_build_object('status', 'gone'); end if;
  select * into a from purple_sector.accounts where team_id = me.team_id and driver = p_driver;
  insert into purple_sector.reports (by_account, about_account, about_name, reason, note)
  values (me.id, a.id, m.driver, p_reason, left(trim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]<>]+', ' ', 'g')), 300));
  return jsonb_build_object('status', 'ok');
end $$;

-- 'done' puts a report away. 'close' signs an account out everywhere and keeps it out. 'reopen' undoes that.
create function public.ps_owner_act(p_token text, p_act text, p_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token);
begin
  if not exists (select 1 from purple_sector.accounts where id = s.account_id and owner) then raise exception 'signed out' using errcode = '28000'; end if;
  if p_act = 'done' then update purple_sector.reports set done = true where id = p_id;
  elsif p_act = 'close' then
    update purple_sector.accounts set closed = true where id = p_id and not owner;
    if found then
      delete from purple_sector.sessions where account_id = p_id;
      delete from purple_sector.invites i using purple_sector.teams t where t.id = i.team_id and t.host = p_id;
      update purple_sector.reports set done = true where about_account = p_id;
    end if;
  elsif p_act = 'reopen' then update purple_sector.accounts set closed = false where id = p_id;
  else raise exception 'bad action'; end if;
  return jsonb_build_object('status', case when found then 'ok' else 'gone' end);
end $$;

-- The owner lets someone in: p_own gives them a private space, otherwise they join the owner's as p_driver. No driver turns them away.
drop function public.ps_account_decide(text, uuid, text);
create function public.ps_account_decide(p_token text, p_id uuid, p_driver text default null, p_own boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; a purple_sector.accounts; t uuid; d text := trim(regexp_replace(coalesce(p_driver, ''), '[[:cntrl:]<>]+', ' ', 'g'));
begin
  select * into me from purple_sector.accounts where id = s.account_id and owner;
  if me.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  perform 1 from purple_sector.teams where id = me.team_id for update;
  select * into a from purple_sector.accounts where id = p_id and team_id is null and asked_team = me.team_id for update;
  if a.id is null then return jsonb_build_object('status', 'gone'); end if;
  if p_driver is null then delete from purple_sector.accounts where id = a.id; return jsonb_build_object('status', 'ok'); end if;
  if length(d) not between 1 and 30 then return jsonb_build_object('status', 'bad name'); end if;
  if p_own then t := purple_sector.new_space(a.id, a.name); else t := me.team_id; end if;
  if exists (select 1 from purple_sector.accounts where team_id = t and driver = d) then return jsonb_build_object('status', 'account'); end if;
  if not exists (select 1 from purple_sector.members where team_id = t and driver = d) then
    perform purple_sector.add_member(t, d, jsonb_build_object('name', a.name));
  end if;
  update purple_sector.accounts set team_id = t, driver = d, asked_team = null where id = a.id;
  return jsonb_build_object('status', 'ok');
end $$;

-- ---- the same calls as before, now leaving out anyone who's blocked
CREATE OR REPLACE FUNCTION public.ps_sync_list(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'rev', rev, 'device', device, 'driver', driver,
    'game', game, 'track', track, 'car', car, 'lap_time', lap_time) order by updated_at)
    from purple_sector.laps where team_id = t and not (driver = any (purple_sector.hidden(p_code, t)))), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_sync_get(p_code text, p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return (select encode(data, 'base64') from purple_sector.laps where team_id = t and id = p_id and not (driver = any (purple_sector.hidden(p_code, t))));
end $function$;

CREATE OR REPLACE FUNCTION public.ps_live_get(p_code text, p_driver text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); r purple_sector.live;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if p_driver = any (purple_sector.hidden(p_code, t)) then return null; end if;
  select * into r from purple_sector.live where team_id = t and driver = p_driver
    and updated_at > now() - interval '30 minutes' order by updated_at desc limit 1;
  if not found then return null; end if;
  if r.seen_at is null or r.seen_at < now() - interval '15 seconds' then
    update purple_sector.live set seen_at = now() where team_id = t and device = r.device;
  end if;
  return jsonb_build_object('age', round(extract(epoch from now() - r.updated_at)::numeric, 1), 'data', r.data);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_live_watch(p_code text, p_driver text, p_from text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); r purple_sector.live;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if p_driver = any (purple_sector.hidden(p_code, t)) then return null; end if;
  select * into r from purple_sector.live where team_id = t and driver = p_driver
    and updated_at > now() - interval '10 minutes' order by updated_at desc limit 1;
  if not found or r.data->'team' is distinct from 'true'::jsonb then return null; end if;
  if r.spot_at is null or r.spot_at < now() - interval '6 seconds' then
    update purple_sector.live set spot_at = now(), seen_at = now(), spotter = left(p_from, 30) where team_id = t and device = r.device;
  end if;
  return jsonb_build_object('age', round(extract(epoch from now() - r.updated_at)::numeric, 1), 'data', r.data, 'calls',
    coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'from', q.from_driver, 'text', q.text,
        'state', case when q.heard_at is not null then 'heard' when q.created_at < now() - interval '20 seconds' then 'missed' else 'sent' end) order by q.id desc)
      from (select * from purple_sector.calls where team_id = t and to_driver = p_driver and created_at > now() - interval '10 minutes'
        order by id desc limit 6) q), '[]'));
end $function$;

CREATE OR REPLACE FUNCTION public.ps_live_team(p_code text, p_driver text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('driver', driver, 'game', data->>'game', 'track', data->>'track',
      'car', data->>'car', 'lap', data->'lap') order by driver) from purple_sector.live
    where team_id = t and driver <> p_driver and not (driver = any (purple_sector.hidden(p_code, t))) and updated_at > now() - interval '45 seconds'
      and data->'on' = 'true' and data->'team' = 'true'), '[]');
end $function$;

CREATE OR REPLACE FUNCTION public.ps_call_send(p_code text, p_from text, p_pin text, p_to text, p_text text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); s text; m text := trim(regexp_replace(coalesce(p_text, ''), '[[:cntrl:]<>]+', ' ', 'g'));
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_from, p_pin);
  if s <> 'ok' then return jsonb_build_object('status', s); end if;
  if length(m) not between 1 and 80 or p_from = p_to then raise exception 'bad call'; end if;
  if p_to = any (purple_sector.hidden(p_pin, t)) then return jsonb_build_object('status', 'off track'); end if;
  if not exists (select 1 from purple_sector.live where team_id = t and driver = p_to and updated_at > now() - interval '45 seconds'
      and data->'on' = 'true' and data->'team' = 'true') then return jsonb_build_object('status', 'off track'); end if;
  if (select count(*) from purple_sector.calls where team_id = t and to_driver = p_to and created_at > now() - interval '30 seconds') >= 8 then
    return jsonb_build_object('status', 'slow down'); end if;
  delete from purple_sector.calls where team_id = t and created_at < now() - interval '1 hour';
  insert into purple_sector.calls (team_id, to_driver, from_driver, text) values (t, p_to, p_from, m);
  return jsonb_build_object('status', 'ok');
end $function$;

create or replace function public.ps_member_list(p_code text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('driver', m.driver, 'data', m.data, 'account', a.id is not null) order by m.driver)
    from purple_sector.members m left join purple_sector.accounts a on a.team_id = m.team_id and a.driver = m.driver where m.team_id = t and not (m.driver = any (purple_sector.hidden(p_code, t)))), '[]'::jsonb);
end $$;

create or replace function public.ps_setup_list(p_code text, p_driver text, p_pin text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code); s text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_driver, p_pin);
  if s is distinct from 'ok' then return jsonb_build_object('status', s); end if;
  return jsonb_build_object('status', 'ok', 'setups', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'driver', driver,
      'title', title, 'game', game, 'track', track, 'car', car, 'kind', kind, 'notes', notes, 'lap_time', lap_time,
      'shared', shared, 'file_name', file_name, 'updated_at', updated_at) order by updated_at desc)
    from purple_sector.setups where team_id = t and (shared and not (driver = any (purple_sector.hidden(p_code, t))) or driver = p_driver)), '[]'));
end $$;

create or replace function public.ps_setup_get(p_code text, p_driver text, p_pin text, p_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code); s text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_driver, p_pin);
  if s is distinct from 'ok' then return jsonb_build_object('status', s); end if;
  return jsonb_build_object('status', 'ok', 'file', (select file from purple_sector.setups
    where team_id = t and id = p_id and (shared and not (driver = any (purple_sector.hidden(p_code, t))) or driver = p_driver)));
end $$;

-- ---- closed accounts can't sign in, and the PC app and its updates come from the front door for everyone
CREATE OR REPLACE FUNCTION public.ps_account_login(p_email text, p_password text, p_device text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a purple_sector.accounts; s text;
begin
  select * into a from purple_sector.accounts where email = lower(trim(p_email));
  s := purple_sector.check_pass(a.id, p_password);
  if s <> 'ok' then return jsonb_build_object('status', s); end if;
  if a.closed then return jsonb_build_object('status', 'closed'); end if;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'email', a.email, 'name', a.name, 'driver', a.driver);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_reset(p_email text, p_recovery text, p_new text, p_device text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a purple_sector.accounts; r text; c text := purple_sector.new_recovery();
begin
  select * into a from purple_sector.accounts where email = lower(trim(p_email)) for update;
  if a.id is null or a.recovery_hash <> purple_sector.recovery_hash(p_recovery) then return jsonb_build_object('status', 'wrong'); end if;
  if a.closed then return jsonb_build_object('status', 'closed'); end if;
  r := purple_sector.pass_problem(a.email, p_new);
  if r is not null then return jsonb_build_object('status', r); end if;
  update purple_sector.accounts set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), recovery_hash = purple_sector.recovery_hash(c),
    fails = 0, locked_until = null where id = a.id;
  delete from purple_sector.sessions where account_id = a.id;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'recovery', c, 'email', a.email, 'name', a.name, 'driver', a.driver);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_download(p_token text, p_full boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; f purple_sector.tester_app;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id for update;
  if a.team_id is null then return jsonb_build_object('status', 'waiting', 'name', a.name); end if;
  select * into f from purple_sector.tester_app where team_id = (select id from purple_sector.teams where front_door);
  if f.team_id is null then return jsonb_build_object('status', 'not up', 'name', a.name); end if;
  if p_full then
    if a.downloads >= 30 then return jsonb_build_object('status', 'limit', 'name', a.name); end if;
    update purple_sector.accounts set downloads = downloads + 1 where id = a.id;
  end if;
  return jsonb_build_object('status', 'ok', 'name', a.name, 'uploaded_at', f.uploaded_at, 'data', case when p_full then encode(f.data, 'base64') end);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_update_get(p_code text, p_full boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return (select jsonb_build_object('version', version, 'notes', notes, 'signature', signature, 'sent_at', sent_at,
            'data', case when p_full then encode(data, 'base64') end)
          from purple_sector.updates where team_id = case when p_code like 'fvs\_%' then (select id from purple_sector.teams where front_door) else t end);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_delete(p_token text, p_password text, p_laps boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; r text;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  r := purple_sector.check_pass(s.account_id, p_password);
  if r <> 'ok' then return jsonb_build_object('status', r); end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  if a.owner then return jsonb_build_object('status', 'owner'); end if; -- nobody else could let people in
  if a.driver is null then delete from purple_sector.accounts where id = a.id; return jsonb_build_object('status', 'ok'); end if;
  if p_laps then
    delete from purple_sector.laps where team_id = a.team_id and driver = a.driver;
    delete from purple_sector.live where team_id = a.team_id and driver = a.driver;
  end if;
  delete from purple_sector.members where team_id = a.team_id and driver = a.driver; -- takes the account and phones with it
  perform purple_sector.tidy(a.team_id);
  return jsonb_build_object('status', 'ok');
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_me(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; o jsonb;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  if s.last_at < now() - interval '5 minutes' then update purple_sector.sessions set last_at = now() where id = s.id; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  o := jsonb_build_object('email', a.email, 'name', a.name, 'driver', a.driver, 'owner', a.owner, 'devices',
    (select jsonb_agg(jsonb_build_object('id', id, 'device', device, 'last_at', last_at, 'here', id = s.id) order by id = s.id desc, last_at desc)
      from purple_sector.sessions where account_id = a.id and last_at > now() - interval '180 days'),
    'by', (select x.name from purple_sector.accounts x where x.team_id = a.asked_team and x.owner limit 1));
  if a.team_id is not null then
    o := o || jsonb_build_object('space', jsonb_build_object('mine', purple_sector.host_of(a.team_id) = a.id,
      'host', (select name from purple_sector.accounts where id = purple_sector.host_of(a.team_id)),
      'invite', (select expires_at from purple_sector.invites where team_id = a.team_id and expires_at > now() and purple_sector.host_of(a.team_id) = a.id),
      'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.name) from purple_sector.blocks b join purple_sector.accounts x on x.id = b.blocked_id where b.account_id = a.id), '[]')));
  end if;
  if a.owner then
    o := o || jsonb_build_object('reports', (select count(*) from purple_sector.reports where not done),
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'email', email, 'name', name, 'driver', driver) order by created_at)
        from purple_sector.accounts where team_id is null and asked_team = a.team_id), '[]'),
      'free', coalesce((select jsonb_agg(d order by d) from (select driver d from purple_sector.laps where team_id = a.team_id
        except select driver from purple_sector.accounts where team_id = a.team_id) q), '[]'));
  end if;
  return o;
end $function$;

create or replace function public.ps_owner_stats(p_token text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; t uuid;
begin
  select * into me from purple_sector.accounts where id = s.account_id and owner;
  if me.id is null or me.team_id is null then raise exception 'signed out' using errcode = '28000'; end if;
  t := me.team_id;
  return jsonb_build_object(
    'accounts', (select count(*) from purple_sector.accounts where team_id is not null),
    'spaces', (select count(distinct team_id) from purple_sector.accounts where team_id is not null),
    'new_week', (select count(*) from purple_sector.accounts where team_id is not null and created_at > now() - interval '7 days'),
    'waiting', (select count(*) from purple_sector.accounts where team_id is null),
    'active_week', (select count(distinct a.id) from purple_sector.accounts a join purple_sector.sessions x on x.account_id = a.id where a.team_id is not null and x.last_at > now() - interval '7 days'),
    'all_laps', (select count(*) from purple_sector.laps),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'at', r.created_at, 'reason', r.reason, 'note', r.note, 'about', r.about_name,
        'about_id', x.id, 'about_email', x.email, 'closed', x.closed, 'by', b.name, 'by_email', b.email) order by r.created_at desc)
      from purple_sector.reports r left join purple_sector.accounts x on x.id = r.about_account left join purple_sector.accounts b on b.id = r.by_account where not r.done), '[]'),
    'closed', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'email', email) order by name) from purple_sector.accounts where closed), '[]'),
    'laps', (select count(*) from purple_sector.laps where team_id = t),
    'laps_week', (select count(*) from purple_sector.laps where updated_at > now() - interval '7 days'),
    'lap_bytes', (select coalesce(sum(octet_length(data)), 0) from purple_sector.laps where team_id = t),
    'setups', (select count(*) from purple_sector.setups where team_id = t),
    'db_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'drivers', coalesce((select jsonb_agg(jsonb_build_object('driver', q.driver, 'laps', q.laps, 'last_lap', q.last_lap, 'account', q.account, 'here', q.team_id = t, 'space', q.space) order by q.team_id = t desc, q.last_lap desc nulls last, q.driver)
      from (select d.team_id, d.driver, count(l.id) laps, max(l.updated_at) last_lap, exists (select 1 from purple_sector.accounts a where a.team_id = d.team_id and a.driver = d.driver) account,
          (select name from purple_sector.accounts where id = purple_sector.host_of(d.team_id)) space
        from (select team_id, driver from purple_sector.laps union select team_id, driver from purple_sector.members) d
          left join purple_sector.laps l on l.team_id = d.team_id and l.driver = d.driver group by d.team_id, d.driver limit 300) q), '[]'),
    'problems', coalesce((select jsonb_agg(jsonb_build_object('where', place, 'what', what, 'version', version, 'times', times, 'last_at', last_at))
      from (select * from purple_sector.problems where last_at > now() - interval '30 days' order by last_at desc limit 25) p), '[]'));
end $$;

-- ---- who may call what
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('ps_space_invite', 'ps_space_join', 'ps_space_leave', 'ps_space_remove', 'ps_block', 'ps_report', 'ps_owner_act', 'ps_account_decide') or n.nspname = 'purple_sector' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ '^purple_sector\.' then execute format('grant execute on function %s to anon, service_role', f); end if;
  end loop;
end $$;
