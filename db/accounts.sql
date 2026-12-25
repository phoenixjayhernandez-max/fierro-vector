-- Fierro Vector accounts: a username and password that work on any phone, with no code from the PC.
-- Kept apart from Premier Racing Info's logins. An account belongs to one driver in one team.
-- Tokens: fvs_ is a signed-in phone, fvi_ is an invite. Only scrambled copies of tokens and passwords are stored.

create table purple_sector.accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  pass_hash text not null,
  recovery_hash text not null,
  team_id uuid not null,
  driver text not null,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  unique (team_id, driver),
  foreign key (team_id, driver) references purple_sector.members (team_id, driver) on delete cascade
);
create unique index accounts_username_key on purple_sector.accounts (lower(username));

create table purple_sector.sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references purple_sector.accounts (id) on delete cascade,
  token_hash text not null unique,
  device text not null default '',
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index sessions_account_idx on purple_sector.sessions (account_id);

create table purple_sector.invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references purple_sector.teams (id) on delete cascade,
  account_id uuid not null references purple_sector.accounts (id) on delete cascade,
  code_hash text not null unique,
  uses_left int not null default 5,
  expires_at timestamptz not null default now() + interval '7 days'
);
create index invites_team_idx on purple_sector.invites (team_id);
create index invites_account_idx on purple_sector.invites (account_id);

alter table purple_sector.accounts enable row level security;
alter table purple_sector.sessions enable row level security;
alter table purple_sector.invites enable row level security;
revoke all on purple_sector.accounts, purple_sector.sessions, purple_sector.invites from public, anon, authenticated;

-- ---- helpers, not reachable from outside
create function purple_sector.sha(p text) returns text language sql immutable set search_path to '' as $$
  select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;

create function purple_sector.session_for(p_token text) returns purple_sector.sessions language sql stable set search_path to '' as $$
  select s from purple_sector.sessions s where p_token like 'fvs\_%' and length(p_token) = 68
    and s.token_hash = purple_sector.sha(p_token) and s.last_at > now() - interval '180 days' $$;

create function purple_sector.new_session(p_account uuid, p_device text) returns text language plpgsql set search_path to '' as $$
declare k text := 'fvs_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into purple_sector.sessions (account_id, token_hash, device)
  values (p_account, purple_sector.sha(k), left(regexp_replace(coalesce(p_device, ''), '[[:cntrl:]<>]+', ' ', 'g'), 40));
  delete from purple_sector.sessions where id in (select id from purple_sector.sessions where account_id = p_account order by last_at desc, created_at desc offset 10);
  return k;
end $$;

-- 100 random bits, written without letters and numbers that look alike
create function purple_sector.new_recovery() returns text language plpgsql set search_path to '' as $$
declare b bytea := extensions.gen_random_bytes(20); a text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; o text := '';
begin
  for i in 0..19 loop
    o := o || substr(a, get_byte(b, i) % 32 + 1, 1);
    if i % 4 = 3 and i < 19 then o := o || '-'; end if;
  end loop;
  return o;
end $$;

create function purple_sector.recovery_hash(p text) returns text language sql immutable set search_path to '' as $$
  select purple_sector.sha(regexp_replace(upper(coalesce(p, '')), '[^A-Z0-9]', '', 'g')) $$;

create function purple_sector.pass_problem(p_username text, p_password text) returns text language sql immutable set search_path to '' as $$
  select case when coalesce(length(p_password), 0) < 8 then 'short'
    when octet_length(p_password) > 72 then 'long'
    when lower(p_password) = lower(p_username) or lower(p_password) in ('password', 'password1', 'password123', '12345678', '123456789',
      '1234567890', 'qwertyui', 'qwerty123', '11111111', '00000000', 'iloveyou', 'fierrovector', 'fierro123') then 'easy' end $$;

-- 'ok', 'wrong' or 'locked'. Ten wrong tries in a row locks the account for 15 minutes.
create function purple_sector.check_pass(p_account uuid, p_password text) returns text language plpgsql set search_path to '' as $$
declare a purple_sector.accounts;
begin
  select * into a from purple_sector.accounts where id = p_account for update;
  if not found then
    perform extensions.crypt(left(coalesce(p_password, ''), 72), extensions.gen_salt('bf', 10)); -- a made-up name takes as long as a real one
    return 'wrong';
  end if;
  if a.locked_until > now() then return 'locked'; end if;
  if a.pass_hash = extensions.crypt(coalesce(p_password, ''), a.pass_hash) and octet_length(p_password) <= 72 then
    if a.fails > 0 or a.locked_until is not null then update purple_sector.accounts set fails = 0, locked_until = null where id = a.id; end if;
    return 'ok';
  end if;
  update purple_sector.accounts set fails = case when a.fails >= 9 then 0 else a.fails + 1 end,
    locked_until = case when a.fails >= 9 then now() + interval '15 minutes' end where id = a.id;
  return 'wrong';
end $$;

-- ---- the two checks every other function already uses now take a signed-in phone too
create or replace function purple_sector.team_for(p_code text) returns uuid language sql stable set search_path to '' as $$
  select id from purple_sector.teams
  where length(p_code) >= 20 and p_code not like 'fvs\_%' and code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex')
  union all
  select a.team_id from purple_sector.session_for(p_code) s join purple_sector.accounts a on a.id = s.account_id
  limit 1 $$;

create or replace function purple_sector.check_pin(t uuid, p_driver text, p_pin text) returns text language plpgsql set search_path to '' as $$
declare m purple_sector.members;
begin
  if p_pin like 'fvs\_%' then
    return case when exists (select 1 from purple_sector.session_for(p_pin) s join purple_sector.accounts a on a.id = s.account_id
      where a.team_id = t and a.driver = p_driver) then 'ok' else 'bad pin' end;
  end if;
  if exists (select 1 from purple_sector.accounts where team_id = t and driver = p_driver) then return 'account'; end if; -- the password replaced the PIN
  select * into m from purple_sector.members where team_id = t and driver = p_driver for update;
  if not found then return 'none'; end if;
  if m.locked_until > now() then return 'locked'; end if;
  if m.pin_hash = encode(sha256(convert_to(m.pin_salt || coalesce(p_pin, ''), 'UTF8')), 'hex') then
    if m.fails > 0 or m.locked_until is not null then
      update purple_sector.members set fails = 0, locked_until = null where team_id = t and driver = p_driver;
    end if;
    return 'ok';
  end if;
  update purple_sector.members set fails = case when m.fails >= 4 then 0 else m.fails + 1 end,
    locked_until = case when m.fails >= 4 then now() + interval '15 minutes' end
    where team_id = t and driver = p_driver;
  return 'bad pin';
end $$;

create or replace function public.ps_member_list(p_code text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('driver', m.driver, 'data', m.data, 'account', a.id is not null) order by m.driver)
    from purple_sector.members m left join purple_sector.accounts a on a.team_id = m.team_id and a.driver = m.driver where m.team_id = t), '[]'::jsonb);
end $$;

-- ---- what the app calls
-- Needs the code from the PC or a friend's invite, so nobody can sign up while testing is private.
create function public.ps_account_new(p_code text, p_driver text, p_pin text, p_username text, p_password text, p_device text, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare t uuid; inv purple_sector.invites; s text; r text := purple_sector.new_recovery(); a uuid; d text := trim(coalesce(p_driver, '')); salt text := gen_random_uuid()::text;
begin
  if p_code like 'fvi\_%' then
    select * into inv from purple_sector.invites where code_hash = purple_sector.sha(p_code) and uses_left > 0 and expires_at > now() for update;
    t := inv.team_id;
  elsif p_code not like 'fvs\_%' then t := purple_sector.team_for(p_code); end if;
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if length(d) not between 1 and 30 then raise exception 'bad driver'; end if;
  if coalesce(p_username, '') !~ '^[A-Za-z0-9_]{3,20}$' then return jsonb_build_object('status', 'bad name'); end if;
  s := purple_sector.pass_problem(p_username, p_password);
  if s is not null then return jsonb_build_object('status', s); end if;
  if coalesce(jsonb_typeof(p_data), '') <> 'object' or octet_length(p_data::text) > 100000 then raise exception 'bad data'; end if;
  perform 1 from purple_sector.teams where id = t for update;
  s := purple_sector.check_pin(t, d, p_pin);
  if s not in ('ok', 'none') then return jsonb_build_object('status', s); end if;
  if exists (select 1 from purple_sector.accounts where lower(username) = lower(p_username)) then return jsonb_build_object('status', 'taken'); end if;
  if s = 'none' then
    if (select count(*) from purple_sector.members where team_id = t) >= 20 then raise exception 'team is full'; end if;
    insert into purple_sector.members (team_id, driver, data, pin_salt, pin_hash) values (t, d, p_data, salt, purple_sector.sha(gen_random_uuid()::text));
  end if;
  begin
    insert into purple_sector.accounts (username, pass_hash, recovery_hash, team_id, driver)
    values (p_username, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), purple_sector.recovery_hash(r), t, d) returning id into a;
  exception when unique_violation then raise exception 'taken' using errcode = '23505'; end;
  if inv.id is not null then update purple_sector.invites set uses_left = uses_left - 1 where id = inv.id; end if;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a, p_device), 'recovery', r, 'username', p_username, 'driver', d);
end $$;

create function public.ps_account_login(p_username text, p_password text, p_device text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare a purple_sector.accounts; s text;
begin
  select * into a from purple_sector.accounts where lower(username) = lower(trim(p_username));
  s := purple_sector.check_pass(a.id, p_password);
  if s <> 'ok' then return jsonb_build_object('status', s); end if;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'username', a.username, 'driver', a.driver);
end $$;

create function public.ps_account_me(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  if s.last_at < now() - interval '5 minutes' then update purple_sector.sessions set last_at = now() where id = s.id; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  return jsonb_build_object('username', a.username, 'driver', a.driver, 'devices',
    (select jsonb_agg(jsonb_build_object('id', id, 'device', device, 'last_at', last_at, 'here', id = s.id) order by id = s.id desc, last_at desc)
      from purple_sector.sessions where account_id = a.id and last_at > now() - interval '180 days'));
end $$;

-- p_id signs out one of your other phones. Without it, this phone.
create function public.ps_account_out(p_token text, p_id uuid default null) returns boolean language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token);
begin
  if s.id is null then return p_id is null; end if;
  delete from purple_sector.sessions where account_id = s.account_id and id = coalesce(p_id, s.id);
  return found;
end $$;

-- A new password signs out every other phone.
create function public.ps_account_password(p_token text, p_password text, p_new text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; r text;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  r := coalesce(purple_sector.pass_problem(a.username, p_new), purple_sector.check_pass(a.id, p_password));
  if r = 'ok' then
    update purple_sector.accounts set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = a.id;
    delete from purple_sector.sessions where account_id = a.id and id <> s.id;
  end if;
  return jsonb_build_object('status', r);
end $$;

create function public.ps_account_recovery(p_token text, p_password text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); r text; c text := purple_sector.new_recovery();
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  r := purple_sector.check_pass(s.account_id, p_password);
  if r <> 'ok' then return jsonb_build_object('status', r); end if;
  update purple_sector.accounts set recovery_hash = purple_sector.recovery_hash(c) where id = s.account_id;
  return jsonb_build_object('status', 'ok', 'recovery', c);
end $$;

-- Forgot password: the recovery code works once, then a new one takes its place. Every phone is signed out.
create function public.ps_account_reset(p_username text, p_recovery text, p_new text, p_device text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare a purple_sector.accounts; r text; c text := purple_sector.new_recovery();
begin
  select * into a from purple_sector.accounts where lower(username) = lower(trim(p_username)) for update;
  if a.id is null or a.recovery_hash <> purple_sector.recovery_hash(p_recovery) then return jsonb_build_object('status', 'wrong'); end if;
  r := purple_sector.pass_problem(a.username, p_new);
  if r is not null then return jsonb_build_object('status', r); end if;
  update purple_sector.accounts set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), recovery_hash = purple_sector.recovery_hash(c),
    fails = 0, locked_until = null where id = a.id;
  delete from purple_sector.sessions where account_id = a.id;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'recovery', c, 'username', a.username, 'driver', a.driver);
end $$;

create function public.ps_account_delete(p_token text, p_password text, p_laps boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; r text;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  r := purple_sector.check_pass(s.account_id, p_password);
  if r <> 'ok' then return jsonb_build_object('status', r); end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  if p_laps then
    delete from purple_sector.laps where team_id = a.team_id and driver = a.driver;
    delete from purple_sector.live where team_id = a.team_id and driver = a.driver;
  end if;
  delete from purple_sector.members where team_id = a.team_id and driver = a.driver; -- takes the account, phones and invites with it
  return jsonb_build_object('status', 'ok');
end $$;

-- An invite lasts 7 days and lets in up to 5 people. It can't read laps, only sign up.
create function public.ps_invite_new(p_token text) returns text language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; k text := 'fvi_' || encode(extensions.gen_random_bytes(20), 'hex');
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  delete from purple_sector.invites where team_id = a.team_id and (expires_at < now() or uses_left < 1);
  delete from purple_sector.invites where id in (select id from purple_sector.invites where account_id = a.id order by expires_at desc offset 9);
  insert into purple_sector.invites (team_id, account_id, code_hash) values (a.team_id, a.id, purple_sector.sha(k));
  return k;
end $$;

create function public.ps_invite_open(p_code text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare i purple_sector.invites;
begin
  select * into i from purple_sector.invites where code_hash = purple_sector.sha(p_code) and uses_left > 0 and expires_at > now();
  if i.id is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return jsonb_build_object('from', (select coalesce(nullif(m.data->>'name', ''), m.driver) from purple_sector.accounts a
      join purple_sector.members m on m.team_id = a.team_id and m.driver = a.driver where a.id = i.account_id),
    'drivers', coalesce((select jsonb_agg(d order by d) from (select driver d from purple_sector.laps where team_id = i.team_id
      except select driver from purple_sector.accounts where team_id = i.team_id
      except select driver from purple_sector.members where team_id = i.team_id) q), '[]'));
end $$;

-- ---- who may call what
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and (p.proname like 'ps\_account\_%' or p.proname like 'ps\_invite\_%')) or n.nspname = 'purple_sector' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ '^purple_sector\.' then execute format('grant execute on function %s to anon, service_role', f); end if;
  end loop;
end $$;
