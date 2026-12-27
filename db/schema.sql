-- Everything Fierro Vector needs in a database of its own. Run once on an empty Supabase project, then db/setups.sql.
create extension if not exists pgcrypto with schema extensions;
create schema purple_sector;
revoke all on schema purple_sector from public, anon, authenticated;

create table purple_sector."accounts" (
  "id" uuid default gen_random_uuid() not null,
  "email" text not null,
  "name" text not null,
  "pass_hash" text not null,
  "recovery_hash" text not null,
  "asked_team" uuid,
  "team_id" uuid,
  "driver" text,
  "owner" boolean default false not null,
  "downloads" integer default 0 not null,
  "fails" integer default 0 not null,
  "locked_until" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null
);
create table purple_sector."calls" (
  "id" bigint generated always as identity not null,
  "team_id" uuid not null,
  "to_driver" text not null,
  "from_driver" text not null,
  "text" text not null,
  "created_at" timestamp with time zone default now() not null,
  "heard_at" timestamp with time zone
);
create table purple_sector."laps" (
  "id" uuid default gen_random_uuid() not null,
  "team_id" uuid not null,
  "device" text not null,
  "driver" text not null,
  "game" text not null,
  "track" text not null,
  "car" text not null,
  "lap_time" double precision not null,
  "data" bytea not null,
  "rev" uuid default gen_random_uuid() not null,
  "updated_at" timestamp with time zone default now() not null
);
create table purple_sector."live" (
  "team_id" uuid not null,
  "device" text not null,
  "driver" text not null,
  "data" jsonb not null,
  "updated_at" timestamp with time zone default now() not null,
  "seen_at" timestamp with time zone,
  "spot_at" timestamp with time zone,
  "spotter" text
);
create table purple_sector."members" (
  "team_id" uuid not null,
  "driver" text not null,
  "data" jsonb default '{}'::jsonb not null,
  "pin_salt" text not null,
  "pin_hash" text not null,
  "fails" integer default 0 not null,
  "locked_until" timestamp with time zone,
  "updated_at" timestamp with time zone default now() not null
);
create table purple_sector."sessions" (
  "id" uuid default gen_random_uuid() not null,
  "account_id" uuid not null,
  "token_hash" text not null,
  "device" text default ''::text not null,
  "created_at" timestamp with time zone default now() not null,
  "last_at" timestamp with time zone default now() not null
);
create table purple_sector."teams" (
  "id" uuid default gen_random_uuid() not null,
  "name" text not null,
  "code_hash" text not null,
  "created_at" timestamp with time zone default now() not null,
  "front_door" boolean default false not null,
  "owner_driver" text
);
create table purple_sector."tester_app" (
  "team_id" uuid not null,
  "data" bytea not null,
  "uploaded_at" timestamp with time zone default now() not null
);
create table purple_sector."testers" (
  "id" uuid default gen_random_uuid() not null,
  "team_id" uuid not null,
  "name" text not null,
  "key_hash" text not null,
  "downloads" integer default 0 not null,
  "opened_at" timestamp with time zone,
  "last_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null
);
create table purple_sector."updates" (
  "team_id" uuid not null,
  "publish_hash" text,
  "version" integer default 0 not null,
  "notes" text default ''::text not null,
  "signature" text default ''::text not null,
  "data" bytea,
  "sent_at" timestamp with time zone
);
alter table purple_sector."accounts" add constraint "accounts_pkey" PRIMARY KEY (id);
alter table purple_sector."calls" add constraint "calls_pkey" PRIMARY KEY (id);
alter table purple_sector."laps" add constraint "laps_pkey" PRIMARY KEY (id);
alter table purple_sector."live" add constraint "live_pkey" PRIMARY KEY (team_id, device);
alter table purple_sector."members" add constraint "members_pkey" PRIMARY KEY (team_id, driver);
alter table purple_sector."sessions" add constraint "sessions_pkey" PRIMARY KEY (id);
alter table purple_sector."teams" add constraint "teams_pkey" PRIMARY KEY (id);
alter table purple_sector."tester_app" add constraint "tester_app_pkey" PRIMARY KEY (team_id);
alter table purple_sector."testers" add constraint "testers_pkey" PRIMARY KEY (id);
alter table purple_sector."updates" add constraint "updates_pkey" PRIMARY KEY (team_id);
alter table purple_sector."accounts" add constraint "accounts_email_key" UNIQUE (email);
alter table purple_sector."accounts" add constraint "accounts_team_id_driver_key" UNIQUE (team_id, driver);
alter table purple_sector."laps" add constraint "laps_team_id_device_game_track_car_key" UNIQUE (team_id, device, game, track, car);
alter table purple_sector."sessions" add constraint "sessions_token_hash_key" UNIQUE (token_hash);
alter table purple_sector."teams" add constraint "teams_code_hash_key" UNIQUE (code_hash);
alter table purple_sector."testers" add constraint "testers_key_hash_key" UNIQUE (key_hash);
alter table purple_sector."accounts" add constraint "accounts_check" CHECK (((team_id IS NULL) = (driver IS NULL)));
alter table purple_sector."accounts" add constraint "accounts_email_check" CHECK (((email = lower(email)) AND (length(email) <= 254) AND (email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'::text)));
alter table purple_sector."accounts" add constraint "accounts_name_check" CHECK (((length(name) >= 1) AND (length(name) <= 30)));
alter table purple_sector."laps" add constraint "laps_data_check" CHECK (((octet_length(data) >= 100) AND (octet_length(data) <= 800000)));
alter table purple_sector."laps" add constraint "laps_lap_time_check" CHECK (((lap_time > (10)::double precision) AND (lap_time < (3600)::double precision)));
alter table purple_sector."members" add constraint "members_driver_check" CHECK (((length(driver) >= 1) AND (length(driver) <= 30)));
alter table purple_sector."tester_app" add constraint "tester_app_data_check" CHECK (((octet_length(data) >= 1000) AND (octet_length(data) <= 9000000)));
alter table purple_sector."testers" add constraint "testers_name_check" CHECK (((length(name) >= 1) AND (length(name) <= 30)));
alter table purple_sector."updates" add constraint "updates_data_check" CHECK ((octet_length(data) <= 3000000));
alter table purple_sector."accounts" add constraint "accounts_asked_team_fkey" FOREIGN KEY (asked_team) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."accounts" add constraint "accounts_team_id_driver_fkey" FOREIGN KEY (team_id, driver) REFERENCES purple_sector.members(team_id, driver) ON DELETE CASCADE;
alter table purple_sector."calls" add constraint "calls_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."laps" add constraint "laps_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."live" add constraint "live_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."members" add constraint "members_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."sessions" add constraint "sessions_account_id_fkey" FOREIGN KEY (account_id) REFERENCES purple_sector.accounts(id) ON DELETE CASCADE;
alter table purple_sector."tester_app" add constraint "tester_app_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."testers" add constraint "testers_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
alter table purple_sector."updates" add constraint "updates_team_id_fkey" FOREIGN KEY (team_id) REFERENCES purple_sector.teams(id) ON DELETE CASCADE;
CREATE INDEX accounts_asked_idx ON purple_sector.accounts USING btree (asked_team);
CREATE INDEX calls_team_to ON purple_sector.calls USING btree (team_id, to_driver, created_at);
CREATE INDEX sessions_account_idx ON purple_sector.sessions USING btree (account_id);
CREATE UNIQUE INDEX teams_one_front_door ON purple_sector.teams USING btree (front_door) WHERE front_door;
CREATE INDEX testers_team ON purple_sector.testers USING btree (team_id);
alter table purple_sector."accounts" enable row level security;
alter table purple_sector."calls" enable row level security;
alter table purple_sector."laps" enable row level security;
alter table purple_sector."live" enable row level security;
alter table purple_sector."members" enable row level security;
alter table purple_sector."sessions" enable row level security;
alter table purple_sector."teams" enable row level security;
alter table purple_sector."tester_app" enable row level security;
alter table purple_sector."testers" enable row level security;
alter table purple_sector."updates" enable row level security;
revoke all on all tables in schema purple_sector from public, anon, authenticated;
revoke all on all sequences in schema purple_sector from public, anon, authenticated;
set check_function_bodies = off;

CREATE OR REPLACE FUNCTION purple_sector.team_for(p_code text)
 RETURNS uuid
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select id from purple_sector.teams
  where length(p_code) >= 20 and p_code not like 'fvs\_%' and code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex')
  union all
  select a.team_id from purple_sector.session_for(p_code) s join purple_sector.accounts a on a.id = s.account_id
  limit 1 $function$;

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
    from purple_sector.laps where team_id = t), '[]'::jsonb);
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
  return (select encode(data, 'base64') from purple_sector.laps where team_id = t and id = p_id);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_sync_push(p_code text, p_device text, p_driver text, p_game text, p_track text, p_car text, p_lap_time double precision, p_data text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); d bytea;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if coalesce(length(p_device), 0) not between 16 and 64 then raise exception 'bad device'; end if;
  if p_data is null then
    delete from purple_sector.laps where team_id = t and device = p_device and game = left(p_game, 80)
      and track = left(p_track, 80) and car = left(p_car, 80);
    return true;
  end if;
  if length(p_data) > 1100000 then raise exception 'lap too big'; end if;
  d := decode(p_data, 'base64');
  perform 1 from purple_sector.teams where id = t for update;
  if (select coalesce(sum(octet_length(data)), 0) from purple_sector.laps where team_id = t) + octet_length(d) > 100000000
     or (select count(*) from purple_sector.laps where team_id = t) >= 800 then
    raise exception 'team storage is full';
  end if;
  insert into purple_sector.laps (team_id, device, driver, game, track, car, lap_time, data)
  values (t, p_device, left(p_driver, 30), left(p_game, 80), left(p_track, 80), left(p_car, 80), p_lap_time, d)
  on conflict (team_id, device, game, track, car) do update
    set driver = excluded.driver, lap_time = excluded.lap_time, data = excluded.data,
        rev = gen_random_uuid(), updated_at = now();
  return true;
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
          from purple_sector.updates where team_id = t);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_update_send(p_code text, p_publish_key text, p_version integer, p_notes text, p_signature text, p_data text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); u purple_sector.updates;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  select * into u from purple_sector.updates where team_id = t for update;
  if u.publish_hash is null or coalesce(length(p_publish_key), 0) < 32
     or u.publish_hash <> encode(sha256(convert_to(p_publish_key, 'UTF8')), 'hex') then
    raise exception 'not the sender' using errcode = '28000';
  end if;
  if p_version is null or p_version <= u.version then raise exception 'version must go up'; end if;
  if p_data is null or length(p_data) > 4200000 then raise exception 'update too big'; end if;
  update purple_sector.updates set version = p_version, notes = left(coalesce(p_notes, ''), 600),
    signature = p_signature, data = decode(p_data, 'base64'), sent_at = now() where team_id = t;
  return p_version;
end $function$;

CREATE OR REPLACE FUNCTION purple_sector.check_pin(t uuid, p_driver text, p_pin text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.ps_member_list(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('driver', m.driver, 'data', m.data, 'account', a.id is not null) order by m.driver)
    from purple_sector.members m left join purple_sector.accounts a on a.team_id = m.team_id and a.driver = m.driver where m.team_id = t), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_member_login(p_code text, p_driver text, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  return jsonb_build_object('status', purple_sector.check_pin(t, p_driver, p_pin));
end $function$;

CREATE OR REPLACE FUNCTION public.ps_member_save(p_code text, p_driver text, p_pin text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); r text; s text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if coalesce(length(trim(p_driver)), 0) not between 1 and 30 then raise exception 'bad driver'; end if;
  if coalesce(jsonb_typeof(p_data), '') <> 'object' or octet_length(p_data::text) > 100000 then raise exception 'bad data'; end if;
  perform 1 from purple_sector.teams where id = t for update;
  r := purple_sector.check_pin(t, p_driver, p_pin);
  if r = 'ok' then
    update purple_sector.members set data = p_data, updated_at = now() where team_id = t and driver = p_driver;
  elsif r = 'none' then
    if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then raise exception 'bad new pin'; end if;
    if (select count(*) from purple_sector.members where team_id = t) >= 20 then raise exception 'team is full'; end if;
    s := gen_random_uuid()::text;
    insert into purple_sector.members (team_id, driver, data, pin_salt, pin_hash)
    values (t, p_driver, p_data, s, encode(sha256(convert_to(s || p_pin, 'UTF8')), 'hex'));
    r := 'ok';
  end if;
  return jsonb_build_object('status', r);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_member_pin(p_code text, p_driver text, p_pin text, p_new text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); r text; s text := gen_random_uuid()::text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if coalesce(p_new, '') !~ '^[0-9]{4,8}$' then raise exception 'bad new pin'; end if;
  r := purple_sector.check_pin(t, p_driver, p_pin);
  if r = 'ok' then
    update purple_sector.members set pin_salt = s, pin_hash = encode(sha256(convert_to(s || p_new, 'UTF8')), 'hex')
    where team_id = t and driver = p_driver;
  end if;
  return jsonb_build_object('status', r);
end $function$;

CREATE OR REPLACE FUNCTION purple_sector.sender_team(p_code text, p_publish_key text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code);
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if coalesce(length(p_publish_key), 0) < 32 or not exists (select 1 from purple_sector.updates u where u.team_id = t
       and u.publish_hash = encode(sha256(convert_to(p_publish_key, 'UTF8')), 'hex')) then
    raise exception 'not the sender' using errcode = '28000';
  end if;
  return t;
end $function$;

CREATE OR REPLACE FUNCTION public.ps_tester_put(p_code text, p_publish_key text, p_data text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.sender_team(p_code, p_publish_key);
begin
  if p_data is null or length(p_data) > 12000000 then raise exception 'download too big'; end if;
  insert into purple_sector.tester_app (team_id, data) values (t, decode(p_data, 'base64'))
  on conflict (team_id) do update set data = excluded.data, uploaded_at = now();
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.ps_tester_new(p_code text, p_publish_key text, p_name text, p_key text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.sender_team(p_code, p_publish_key); r uuid;
begin
  if coalesce(p_key, '') !~ '^[A-Za-z0-9_-]{32,80}$' then raise exception 'bad new link'; end if;
  if (select count(*) from purple_sector.testers where team_id = t) >= 30 then raise exception 'too many testers'; end if;
  insert into purple_sector.testers (team_id, name, key_hash)
  values (t, left(trim(p_name), 30), encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) returning id into r;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.ps_tester_list(p_code text, p_publish_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.sender_team(p_code, p_publish_key);
begin
  return jsonb_build_object(
    'uploaded_at', (select uploaded_at from purple_sector.tester_app where team_id = t),
    'testers', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'downloads', downloads,
        'opened_at', opened_at, 'last_at', last_at) order by created_at) from purple_sector.testers where team_id = t), '[]'));
end $function$;

CREATE OR REPLACE FUNCTION public.ps_tester_off(p_code text, p_publish_key text, p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.sender_team(p_code, p_publish_key);
begin
  delete from purple_sector.testers where team_id = t and id = p_id;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.ps_tester_open(p_key text, p_full boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r purple_sector.testers; a purple_sector.tester_app;
begin
  if coalesce(length(p_key), 0) between 32 and 80 then
    select * into r from purple_sector.testers where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex') for update;
  end if;
  if r.id is null then raise exception 'link is off' using errcode = '28000'; end if;
  select * into a from purple_sector.tester_app where team_id = r.team_id;
  if p_full then
    if r.downloads >= 5 then raise exception 'no downloads left' using errcode = '28000'; end if;
    if a.team_id is null then raise exception 'nothing to download yet'; end if;
    update purple_sector.testers set downloads = downloads + 1, last_at = now() where id = r.id;
  else
    update purple_sector.testers set opened_at = coalesce(opened_at, now()) where id = r.id;
  end if;
  return jsonb_build_object('name', r.name, 'uploaded_at', a.uploaded_at, 'size', octet_length(a.data),
    'left', 5 - r.downloads - (case when p_full then 1 else 0 end), 'data', case when p_full then encode(a.data, 'base64') end);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_live_push(p_code text, p_device text, p_driver text, p_data jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); s timestamptz;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  if coalesce(length(p_device), 0) not between 16 and 64 then raise exception 'bad device'; end if;
  if coalesce(p_driver, '') = '' or jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text) > 6000 then
    raise exception 'bad live data'; end if;
  if not exists (select 1 from purple_sector.live where team_id = t and device = p_device) then
    delete from purple_sector.live where team_id = t and updated_at < now() - interval '1 day';
    if (select count(*) from purple_sector.live where team_id = t) >= 40 then raise exception 'too many PCs'; end if;
  end if;
  insert into purple_sector.live (team_id, device, driver, data) values (t, p_device, left(p_driver, 30), p_data)
  on conflict (team_id, device) do update set driver = excluded.driver, data = excluded.data, updated_at = now()
  returning seen_at into s;
  return coalesce(s > now() - interval '40 seconds', false);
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
  select * into r from purple_sector.live where team_id = t and driver = p_driver
    and updated_at > now() - interval '30 minutes' order by updated_at desc limit 1;
  if not found then return null; end if;
  if r.seen_at is null or r.seen_at < now() - interval '15 seconds' then
    update purple_sector.live set seen_at = now() where team_id = t and device = r.device;
  end if;
  return jsonb_build_object('age', round(extract(epoch from now() - r.updated_at)::numeric, 1), 'data', r.data);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_live_feed(p_code text, p_device text, p_driver text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t uuid := purple_sector.team_for(p_code); r purple_sector.live; seen boolean; c jsonb := '[]';
begin
  seen := public.ps_live_push(p_code, p_device, p_driver, p_data);
  select * into r from purple_sector.live where team_id = t and device = p_device;
  if coalesce((p_data->>'team')::boolean, false) and coalesce((p_data->>'on')::boolean, false) then
    with h as (update purple_sector.calls set heard_at = now() where team_id = t and to_driver = r.driver and heard_at is null
      and created_at > now() - interval '20 seconds' returning id, from_driver, text)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from', from_driver, 'text', text) order by id), '[]') into c from h;
  end if;
  return jsonb_build_object('seen', seen, 'calls', c,
    'spotter', case when r.spot_at > now() - interval '20 seconds' then r.spotter end);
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
    where team_id = t and driver <> p_driver and updated_at > now() - interval '45 seconds'
      and data->'on' = 'true' and data->'team' = 'true'), '[]');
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
  if not exists (select 1 from purple_sector.live where team_id = t and driver = p_to and updated_at > now() - interval '45 seconds'
      and data->'on' = 'true' and data->'team' = 'true') then return jsonb_build_object('status', 'off track'); end if;
  if (select count(*) from purple_sector.calls where team_id = t and to_driver = p_to and created_at > now() - interval '30 seconds') >= 8 then
    return jsonb_build_object('status', 'slow down'); end if;
  delete from purple_sector.calls where team_id = t and created_at < now() - interval '1 hour';
  insert into purple_sector.calls (team_id, to_driver, from_driver, text) values (t, p_to, p_from, m);
  return jsonb_build_object('status', 'ok');
end $function$;

CREATE OR REPLACE FUNCTION purple_sector.sha(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select encode(sha256(convert_to(p, 'UTF8')), 'hex') $function$;

CREATE OR REPLACE FUNCTION purple_sector.session_for(p_token text)
 RETURNS purple_sector.sessions
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select s from purple_sector.sessions s where p_token like 'fvs\_%' and length(p_token) = 68
    and s.token_hash = purple_sector.sha(p_token) and s.last_at > now() - interval '180 days' $function$;

CREATE OR REPLACE FUNCTION purple_sector.new_session(p_account uuid, p_device text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare k text := 'fvs_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into purple_sector.sessions (account_id, token_hash, device)
  values (p_account, purple_sector.sha(k), left(regexp_replace(coalesce(p_device, ''), '[[:cntrl:]<>]+', ' ', 'g'), 40));
  delete from purple_sector.sessions where id in (select id from purple_sector.sessions where account_id = p_account order by last_at desc, created_at desc offset 10);
  return k;
end $function$;

CREATE OR REPLACE FUNCTION purple_sector.new_recovery()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare b bytea := extensions.gen_random_bytes(20); a text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; o text := '';
begin
  for i in 0..19 loop
    o := o || substr(a, get_byte(b, i) % 32 + 1, 1);
    if i % 4 = 3 and i < 19 then o := o || '-'; end if;
  end loop;
  return o;
end $function$;

CREATE OR REPLACE FUNCTION purple_sector.recovery_hash(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select purple_sector.sha(regexp_replace(upper(coalesce(p, '')), '[^A-Z0-9]', '', 'g')) $function$;

CREATE OR REPLACE FUNCTION purple_sector.pass_problem(p_email text, p_password text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when coalesce(length(p_password), 0) < 8 then 'short'
    when octet_length(p_password) > 72 then 'long'
    when lower(p_password) in (lower(p_email), split_part(lower(p_email), '@', 1)) or lower(p_password) in ('password', 'password1', 'password123', '12345678', '123456789',
      '1234567890', 'qwertyui', 'qwerty123', '11111111', '00000000', 'iloveyou', 'fierrovector', 'fierro123') then 'easy' end $function$;

CREATE OR REPLACE FUNCTION purple_sector.add_member(t uuid, p_driver text, p_data jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select count(*) from purple_sector.members where team_id = t) >= 20 then raise exception 'team is full'; end if;
  insert into purple_sector.members (team_id, driver, data, pin_salt, pin_hash) values (t, p_driver, p_data, gen_random_uuid()::text, purple_sector.sha(gen_random_uuid()::text));
end $function$;

CREATE OR REPLACE FUNCTION purple_sector.check_pass(p_account uuid, p_password text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_new(p_email text, p_password text, p_name text, p_device text, p_code text DEFAULT NULL::text, p_pin text DEFAULT NULL::text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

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
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'email', a.email, 'name', a.name, 'driver', a.driver);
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
  if a.owner then
    o := o || jsonb_build_object('people', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'email', email, 'name', name, 'driver', driver) order by driver is not null, created_at)
        from purple_sector.accounts where id <> a.id and (team_id = a.team_id or team_id is null and asked_team = a.team_id)), '[]'),
      'free', coalesce((select jsonb_agg(d order by d) from (select driver d from purple_sector.laps where team_id = a.team_id
        except select driver from purple_sector.accounts where team_id = a.team_id) q), '[]'));
  end if;
  return o;
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_decide(p_token text, p_id uuid, p_driver text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_out(p_token text, p_id uuid DEFAULT NULL::uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s purple_sector.sessions := purple_sector.session_for(p_token);
begin
  if s.id is null then return p_id is null; end if;
  delete from purple_sector.sessions where account_id = s.account_id and id = coalesce(p_id, s.id);
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_password(p_token text, p_password text, p_new text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_email(p_token text, p_password text, p_new text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s purple_sector.sessions := purple_sector.session_for(p_token); r text; e text := lower(trim(coalesce(p_new, '')));
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  if length(e) > 254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then return jsonb_build_object('status', 'bad email'); end if;
  r := purple_sector.check_pass(s.account_id, p_password);
  if r <> 'ok' then return jsonb_build_object('status', r); end if;
  if exists (select 1 from purple_sector.accounts where email = e and id <> s.account_id) then return jsonb_build_object('status', 'taken'); end if;
  update purple_sector.accounts set email = e where id = s.account_id;
  return jsonb_build_object('status', 'ok', 'email', e);
end $function$;

CREATE OR REPLACE FUNCTION public.ps_account_recovery(p_token text, p_password text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s purple_sector.sessions := purple_sector.session_for(p_token); r text; c text := purple_sector.new_recovery();
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  r := purple_sector.check_pass(s.account_id, p_password);
  if r <> 'ok' then return jsonb_build_object('status', r); end if;
  update purple_sector.accounts set recovery_hash = purple_sector.recovery_hash(c) where id = s.account_id;
  return jsonb_build_object('status', 'ok', 'recovery', c);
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
  r := purple_sector.pass_problem(a.email, p_new);
  if r is not null then return jsonb_build_object('status', r); end if;
  update purple_sector.accounts set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), recovery_hash = purple_sector.recovery_hash(c),
    fails = 0, locked_until = null where id = a.id;
  delete from purple_sector.sessions where account_id = a.id;
  return jsonb_build_object('status', 'ok', 'token', purple_sector.new_session(a.id, p_device), 'recovery', c, 'email', a.email, 'name', a.name, 'driver', a.driver);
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
  return jsonb_build_object('status', 'ok');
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
  select * into f from purple_sector.tester_app where team_id = a.team_id;
  if f.team_id is null then return jsonb_build_object('status', 'not up', 'name', a.name); end if;
  if p_full then
    if a.downloads >= 30 then return jsonb_build_object('status', 'limit', 'name', a.name); end if;
    update purple_sector.accounts set downloads = downloads + 1 where id = a.id;
  end if;
  return jsonb_build_object('status', 'ok', 'name', a.name, 'uploaded_at', f.uploaded_at, 'data', case when p_full then encode(f.data, 'base64') end);
end $function$;

revoke all on function purple_sector.team_for(text) from public, anon, authenticated;
revoke all on function ps_sync_list(text) from public, anon, authenticated;
grant execute on function ps_sync_list(text) to anon, service_role;
revoke all on function ps_sync_get(text,uuid) from public, anon, authenticated;
grant execute on function ps_sync_get(text,uuid) to anon, service_role;
revoke all on function ps_sync_push(text,text,text,text,text,text,double precision,text) from public, anon, authenticated;
grant execute on function ps_sync_push(text,text,text,text,text,text,double precision,text) to anon, service_role;
revoke all on function ps_update_get(text,boolean) from public, anon, authenticated;
grant execute on function ps_update_get(text,boolean) to anon, service_role;
revoke all on function ps_update_send(text,text,integer,text,text,text) from public, anon, authenticated;
grant execute on function ps_update_send(text,text,integer,text,text,text) to anon, service_role;
revoke all on function purple_sector.check_pin(uuid,text,text) from public, anon, authenticated;
revoke all on function ps_member_list(text) from public, anon, authenticated;
grant execute on function ps_member_list(text) to anon, service_role;
revoke all on function ps_member_login(text,text,text) from public, anon, authenticated;
grant execute on function ps_member_login(text,text,text) to anon, service_role;
revoke all on function ps_member_save(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function ps_member_save(text,text,text,jsonb) to anon, service_role;
revoke all on function ps_member_pin(text,text,text,text) from public, anon, authenticated;
grant execute on function ps_member_pin(text,text,text,text) to anon, service_role;
revoke all on function purple_sector.sender_team(text,text) from public, anon, authenticated;
revoke all on function ps_tester_put(text,text,text) from public, anon, authenticated;
grant execute on function ps_tester_put(text,text,text) to anon, service_role;
revoke all on function ps_tester_new(text,text,text,text) from public, anon, authenticated;
grant execute on function ps_tester_new(text,text,text,text) to anon, service_role;
revoke all on function ps_tester_list(text,text) from public, anon, authenticated;
grant execute on function ps_tester_list(text,text) to anon, service_role;
revoke all on function ps_tester_off(text,text,uuid) from public, anon, authenticated;
grant execute on function ps_tester_off(text,text,uuid) to anon, service_role;
revoke all on function ps_tester_open(text,boolean) from public, anon, authenticated;
grant execute on function ps_tester_open(text,boolean) to anon, service_role;
revoke all on function ps_live_push(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function ps_live_push(text,text,text,jsonb) to anon, service_role;
revoke all on function ps_live_get(text,text) from public, anon, authenticated;
grant execute on function ps_live_get(text,text) to anon, service_role;
revoke all on function ps_live_feed(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function ps_live_feed(text,text,text,jsonb) to anon, service_role;
revoke all on function ps_live_team(text,text) from public, anon, authenticated;
grant execute on function ps_live_team(text,text) to anon, service_role;
revoke all on function ps_live_watch(text,text,text) from public, anon, authenticated;
grant execute on function ps_live_watch(text,text,text) to anon, service_role;
revoke all on function ps_call_send(text,text,text,text,text) from public, anon, authenticated;
grant execute on function ps_call_send(text,text,text,text,text) to anon, service_role;
revoke all on function purple_sector.sha(text) from public, anon, authenticated;
revoke all on function purple_sector.session_for(text) from public, anon, authenticated;
revoke all on function purple_sector.new_session(uuid,text) from public, anon, authenticated;
revoke all on function purple_sector.new_recovery() from public, anon, authenticated;
revoke all on function purple_sector.recovery_hash(text) from public, anon, authenticated;
revoke all on function purple_sector.pass_problem(text,text) from public, anon, authenticated;
revoke all on function purple_sector.add_member(uuid,text,jsonb) from public, anon, authenticated;
revoke all on function purple_sector.check_pass(uuid,text) from public, anon, authenticated;
revoke all on function ps_account_new(text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function ps_account_new(text,text,text,text,text,text,jsonb) to anon, service_role;
revoke all on function ps_account_login(text,text,text) from public, anon, authenticated;
grant execute on function ps_account_login(text,text,text) to anon, service_role;
revoke all on function ps_account_me(text) from public, anon, authenticated;
grant execute on function ps_account_me(text) to anon, service_role;
revoke all on function ps_account_decide(text,uuid,text) from public, anon, authenticated;
grant execute on function ps_account_decide(text,uuid,text) to anon, service_role;
revoke all on function ps_account_out(text,uuid) from public, anon, authenticated;
grant execute on function ps_account_out(text,uuid) to anon, service_role;
revoke all on function ps_account_password(text,text,text) from public, anon, authenticated;
grant execute on function ps_account_password(text,text,text) to anon, service_role;
revoke all on function ps_account_email(text,text,text) from public, anon, authenticated;
grant execute on function ps_account_email(text,text,text) to anon, service_role;
revoke all on function ps_account_recovery(text,text) from public, anon, authenticated;
grant execute on function ps_account_recovery(text,text) to anon, service_role;
revoke all on function ps_account_reset(text,text,text,text) from public, anon, authenticated;
grant execute on function ps_account_reset(text,text,text,text) to anon, service_role;
revoke all on function ps_account_delete(text,text,boolean) from public, anon, authenticated;
grant execute on function ps_account_delete(text,text,boolean) to anon, service_role;
revoke all on function ps_account_download(text,boolean) from public, anon, authenticated;
grant execute on function ps_account_download(text,boolean) to anon, service_role;
