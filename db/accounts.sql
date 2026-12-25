-- Fierro Vector accounts: an email and password that work on any phone, with no code from the PC.
-- Kept apart from Premier Racing Info's logins. Someone new signs up, then the owner lets them in as a driver.
-- A token (fvs_) is a signed-in phone. Only scrambled copies of tokens, passwords and recovery codes are stored.

-- New sign-ups knock on this team's door. Its owner is whoever already holds the one PIN in it.
alter table purple_sector.teams add column front_door boolean not null default false, add column owner_driver text;
update purple_sector.teams t set front_door = true, owner_driver = (select min(driver) from purple_sector.members where team_id = t.id)
where (select count(*) from purple_sector.teams) = 1 and (select count(*) from purple_sector.members where team_id = t.id) = 1;
create unique index teams_one_front_door on purple_sector.teams (front_door) where front_door;

create table purple_sector.accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  name text not null check (length(name) between 1 and 30),
  pass_hash text not null,
  recovery_hash text not null,
  asked_team uuid references purple_sector.teams (id) on delete cascade, -- waiting to be let in
  team_id uuid,
  driver text,
  owner boolean not null default false,
  downloads int not null default 0,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  unique (team_id, driver),
  foreign key (team_id, driver) references purple_sector.members (team_id, driver) on delete cascade,
  check ((team_id is null) = (driver is null))
);
create index accounts_asked_idx on purple_sector.accounts (asked_team);

create table purple_sector.sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references purple_sector.accounts (id) on delete cascade,
  token_hash text not null unique,
  device text not null default '',
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index sessions_account_idx on purple_sector.sessions (account_id);

alter table purple_sector.accounts enable row level security;
alter table purple_sector.sessions enable row level security;
revoke all on purple_sector.accounts, purple_sector.sessions from public, anon, authenticated;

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

create function purple_sector.pass_problem(p_email text, p_password text) returns text language sql immutable set search_path to '' as $$
  select case when coalesce(length(p_password), 0) < 8 then 'short'
    when octet_length(p_password) > 72 then 'long'
    when lower(p_password) in (lower(p_email), split_part(lower(p_email), '@', 1)) or lower(p_password) in ('password', 'password1', 'password123', '12345678', '123456789',
      '1234567890', 'qwertyui', 'qwerty123', '11111111', '00000000', 'iloveyou', 'fierrovector', 'fierro123') then 'easy' end $$;

-- a driver whose way in is their account, so the PIN is one nobody knows
create function purple_sector.add_member(t uuid, p_driver text, p_data jsonb) returns void language plpgsql set search_path to '' as $$
begin
  if (select count(*) from purple_sector.members where team_id = t) >= 20 then raise exception 'team is full'; end if;
  insert into purple_sector.members (team_id, driver, data, pin_salt, pin_hash) values (t, p_driver, p_data, gen_random_uuid()::text, purple_sector.sha(gen_random_uuid()::text));
end $$;

-- 'ok', 'wrong' or 'locked'. Ten wrong tries in a row locks the account for 15 minutes.
create function purple_sector.check_pass(p_account uuid, p_password text) returns text language plpgsql set search_path to '' as $$
declare a purple_sector.accounts;
begin
  select * into a from purple_sector.accounts where id = p_account for update;
  if not found then
    perform extensions.crypt(left(coalesce(p_password, ''), 72), extensions.gen_salt('bf', 10)); -- an unknown email takes as long as a real one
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
-- With the code from your own PC (or a PIN) you're in straight away. Without one, you wait for the owner to let you in.
create function public.ps_account_new(p_email text, p_password text, p_name text, p_device text, p_code text default null, p_pin text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare t uuid; s text; r text := purple_sector.new_recovery(); a uuid; d text := trim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>]+', ' ', 'g'));
  e text := lower(trim(coalesce(p_email, ''))); own boolean := false; door boolean := coalesce(p_code, '') = '';
begin
  if door then select id into t from purple_sector.teams where front_door;
  elsif p_code not like 'fvs\_%' then t := purple_sector.team_for(p_code); end if;
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if length(d) not between 1 and 30 then return jsonb_build_object('status', 'bad name'); end if;
  if length(e) > 254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then return jsonb_build_object('status', 'bad email'); end if;
  s := purple_sector.pass_problem(e, p_password);
  if s is not null then return jsonb_build_object('status', s); end if;
  if coalesce(jsonb_typeof(p_data), '') <> 'object' or octet_length(p_data::text) > 100000 then raise exception 'bad data'; end if;
  perform 1 from purple_sector.teams where id = t for update;
  if door then
    if not exists (select 1 from purple_sector.accounts where team_id = t and owner) then return jsonb_build_object('status', 'not open'); end if;
    delete from purple_sector.accounts where asked_team = t and team_id is null and created_at < now() - interval '30 days';
    if (select count(*) from purple_sector.accounts where asked_team = t and team_id is null) >= 50 then return jsonb_build_object('status', 'full'); end if;
  else
    s := purple_sector.check_pin(t, d, p_pin);
    if s not in ('ok', 'none') then return jsonb_build_object('status', s); end if;
  end if;
  if exists (select 1 from purple_sector.accounts where email = e) then return jsonb_build_object('status', 'taken'); end if;
  if not door then
    own := s = 'ok' and exists (select 1 from purple_sector.teams where id = t and owner_driver = d); -- only with that driver's PIN
    if s = 'none' then perform purple_sector.add_member(t, d, p_data); end if;
  end if;
  insert into purple_sector.accounts (email, name, pass_hash, recovery_hash, asked_team, team_id, driver, owner)
  values (e, d, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), purple_sector.recovery_hash(r), case when door then t end,
    case when not door then t end, case when not door then d end, own) returning id into a;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a, p_device), 'recovery', r, 'email', e, 'name', d, 'driver', case when not door then d end);
end $$;

create function public.ps_account_login(p_email text, p_password text, p_device text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare a purple_sector.accounts; s text;
begin
  select * into a from purple_sector.accounts where email = lower(trim(p_email));
  s := purple_sector.check_pass(a.id, p_password);
  if s <> 'ok' then return jsonb_build_object('status', s); end if;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'email', a.email, 'name', a.name, 'driver', a.driver);
end $$;

-- Your account. The owner also gets who's waiting, who's in, and which drivers have laps but no account.
create function public.ps_account_me(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; o jsonb;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  if s.last_at < now() - interval '5 minutes' then update purple_sector.sessions set last_at = now() where id = s.id; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  o := jsonb_build_object('email', a.email, 'name', a.name, 'driver', a.driver, 'owner', a.owner, 'devices',
    (select jsonb_agg(jsonb_build_object('id', id, 'device', device, 'last_at', last_at, 'here', id = s.id) order by id = s.id desc, last_at desc)
      from purple_sector.sessions where account_id = a.id and last_at > now() - interval '180 days'),
    'by', (select x.name from purple_sector.accounts x where x.team_id = a.asked_team and x.owner limit 1));
  if a.owner then
    o := o || jsonb_build_object('people', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'email', email, 'name', name, 'driver', driver) order by driver is not null, created_at)
        from purple_sector.accounts where id <> a.id and (team_id = a.team_id or team_id is null and asked_team = a.team_id)), '[]'),
      'free', coalesce((select jsonb_agg(d order by d) from (select driver d from purple_sector.laps where team_id = a.team_id
        except select driver from purple_sector.accounts where team_id = a.team_id) q), '[]'));
  end if;
  return o;
end $$;

-- The owner lets someone in as a driver, or with no driver: turns them away, or removes them later. Laps are kept.
create function public.ps_account_decide(p_token text, p_id uuid, p_driver text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; a purple_sector.accounts; d text := trim(regexp_replace(coalesce(p_driver, ''), '[[:cntrl:]<>]+', ' ', 'g'));
begin
  select * into me from purple_sector.accounts where id = s.account_id and owner;
  if me.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  perform 1 from purple_sector.teams where id = me.team_id for update;
  select * into a from purple_sector.accounts where id = p_id and not owner and (team_id = me.team_id or team_id is null and asked_team = me.team_id) for update;
  if a.id is null then return jsonb_build_object('status', 'gone'); end if;
  if p_driver is null then delete from purple_sector.accounts where id = a.id; return jsonb_build_object('status', 'ok'); end if;
  if a.team_id is not null then return jsonb_build_object('status', 'ok'); end if;
  if length(d) not between 1 and 30 then return jsonb_build_object('status', 'bad name'); end if;
  if exists (select 1 from purple_sector.accounts where team_id = me.team_id and driver = d) then return jsonb_build_object('status', 'account'); end if;
  if not exists (select 1 from purple_sector.members where team_id = me.team_id and driver = d) then
    perform purple_sector.add_member(me.team_id, d, jsonb_build_object('name', a.name));
  end if;
  update purple_sector.accounts set team_id = me.team_id, driver = d, asked_team = null where id = a.id;
  return jsonb_build_object('status', 'ok');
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
  r := coalesce(purple_sector.pass_problem(a.email, p_new), purple_sector.check_pass(a.id, p_password));
  if r = 'ok' then
    update purple_sector.accounts set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = a.id;
    delete from purple_sector.sessions where account_id = a.id and id <> s.id;
  end if;
  return jsonb_build_object('status', r);
end $$;

create function public.ps_account_email(p_token text, p_password text, p_new text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); r text; e text := lower(trim(coalesce(p_new, '')));
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  if length(e) > 254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then return jsonb_build_object('status', 'bad email'); end if;
  r := purple_sector.check_pass(s.account_id, p_password);
  if r <> 'ok' then return jsonb_build_object('status', r); end if;
  if exists (select 1 from purple_sector.accounts where email = e and id <> s.account_id) then return jsonb_build_object('status', 'taken'); end if;
  update purple_sector.accounts set email = e where id = s.account_id;
  return jsonb_build_object('status', 'ok', 'email', e);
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
create function public.ps_account_reset(p_email text, p_recovery text, p_new text, p_device text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare a purple_sector.accounts; r text; c text := purple_sector.new_recovery();
begin
  select * into a from purple_sector.accounts where email = lower(trim(p_email)) for update;
  if a.id is null or a.recovery_hash <> purple_sector.recovery_hash(p_recovery) then return jsonb_build_object('status', 'wrong'); end if;
  r := purple_sector.pass_problem(a.email, p_new);
  if r is not null then return jsonb_build_object('status', r); end if;
  update purple_sector.accounts set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), recovery_hash = purple_sector.recovery_hash(c),
    fails = 0, locked_until = null where id = a.id;
  delete from purple_sector.sessions where account_id = a.id;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'recovery', c, 'email', a.email, 'name', a.name, 'driver', a.driver);
end $$;

create function public.ps_account_delete(p_token text, p_password text, p_laps boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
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
  return jsonb_build_object('status', 'ok');
end $$;

-- The PC app, only for people who are signed in and let in. Same upload the tester links use.
create function public.ps_account_download(p_token text, p_full boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts; f purple_sector.tester_app;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id for update;
  if a.team_id is null then return jsonb_build_object('status', 'waiting', 'name', a.name); end if;
  select * into f from purple_sector.tester_app where team_id = a.team_id;
  if f.team_id is null then return jsonb_build_object('status', 'not up', 'name', a.name); end if;
  if p_full then
    if a.downloads >= 30 then return jsonb_build_object('status', 'limit', 'name', a.name); end if;
    update purple_sector.accounts set downloads = downloads + 1 where id = a.id;
  end if;
  return jsonb_build_object('status', 'ok', 'name', a.name, 'uploaded_at', f.uploaded_at, 'data', case when p_full then encode(f.data, 'base64') end);
end $$;

-- ---- who may call what
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname like 'ps\_account\_%') or n.nspname = 'purple_sector' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ '^purple_sector\.' then execute format('grant execute on function %s to anon, service_role', f); end if;
  end loop;
end $$;
