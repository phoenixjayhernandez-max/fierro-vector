-- Privacy: each driver chooses what the people in their space can see, and can download everything kept about them.
-- Run after spaces.sql.
alter table purple_sector.accounts add column keeps text[] not null default '{}'
  check (keeps <@ array['laps', 'detail', 'live', 'notes'] and array_ndims(keeps) is distinct from 2 and cardinality(keeps) <= 4);

-- Drivers in this space who keep something to themselves. You always see your own. A PC only has the space's code, which
-- doesn't say who's asking, so it counts as someone else.
create function purple_sector.kept(p_code text, t uuid, p_what text) returns text[] language sql stable set search_path to '' as $$
  select coalesce(array_agg(a.driver), '{}') from purple_sector.accounts a
  where a.team_id = t and p_what = any (a.keeps) and a.id is distinct from (select s.account_id from purple_sector.session_for(p_code) s) $$;

-- Saves the choices. Keeping lap times keeps the details too, since the details have the time in them.
create function public.ps_privacy(p_token text, p_keeps text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); k text[];
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  k := array(select x from unnest(array['laps', 'detail', 'live', 'notes']) x where x = any (p_keeps) or x = 'detail' and 'laps' = any (p_keeps));
  update purple_sector.accounts set keeps = k where id = s.account_id;
  return jsonb_build_object('status', 'ok', 'keeps', to_jsonb(k));
end $$;

-- Everything kept about the person asking, apart from the lap files, which the app fetches one at a time.
create function public.ps_my_data(p_token text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); a purple_sector.accounts;
begin
  if s.id is null then raise exception 'signed out' using errcode = '28000'; end if;
  select * into a from purple_sector.accounts where id = s.account_id;
  return jsonb_build_object(
    'account', jsonb_build_object('email', a.email, 'name', a.name, 'driver', a.driver, 'joined', a.created_at, 'pc_app_downloads', a.downloads, 'kept_private', to_jsonb(a.keeps)),
    'signed_in_on', coalesce((select jsonb_agg(jsonb_build_object('device', device, 'last_used', last_at) order by last_at desc) from purple_sector.sessions where account_id = a.id), '[]'),
    'profile', (select data from purple_sector.members where team_id = a.team_id and driver = a.driver),
    'laps', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'driver', driver, 'game', game, 'track', track, 'car', car, 'lap_time', lap_time, 'saved', updated_at) order by game, track, lap_time)
      from purple_sector.laps where team_id = a.team_id and (driver = a.driver
        or device in (select device from purple_sector.laps where team_id = a.team_id and driver = a.driver) and driver not in (select driver from purple_sector.members where team_id = a.team_id))), '[]'),
    'setups', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'game', game, 'track', track, 'car', car, 'kind', kind, 'notes', notes, 'lap_time', lap_time, 'shared', shared,
        'file_name', file_name, 'file', file, 'saved', updated_at) order by updated_at) from purple_sector.setups where team_id = a.team_id and driver = a.driver), '[]'),
    'live_driving', coalesce((select jsonb_agg(jsonb_build_object('last_sent', updated_at, 'data', data)) from purple_sector.live where team_id = a.team_id and driver = a.driver), '[]'),
    'team_radio', coalesce((select jsonb_agg(jsonb_build_object('from', from_driver, 'to', to_driver, 'text', text, 'sent', created_at) order by created_at)
      from purple_sector.calls where team_id = a.team_id and a.driver in (from_driver, to_driver)), '[]'),
    'blocked', coalesce((select jsonb_agg(x.name order by x.name) from purple_sector.blocks b join purple_sector.accounts x on x.id = b.blocked_id where b.account_id = a.id), '[]'),
    'reports_sent', coalesce((select jsonb_agg(jsonb_build_object('about', about_name, 'reason', reason, 'note', note, 'sent', created_at) order by created_at) from purple_sector.reports where by_account = a.id), '[]'));
end $$;

-- ---- the same calls as before, now leaving out what people keep to themselves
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
    'game', game, 'track', track, 'car', car, 'lap_time', lap_time)
      || case when not (driver = any (purple_sector.kept(p_code, t, 'detail'))) then '{}'::jsonb else '{"locked": true}' end order by updated_at)
    from purple_sector.laps where team_id = t and not (driver = any (purple_sector.hidden(p_code, t))) and not (driver = any (purple_sector.kept(p_code, t, 'laps')))
      and (p_code like 'fvs\_%' or not (driver = any (purple_sector.kept(p_code, t, 'detail'))))), '[]'::jsonb);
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
  return (select encode(data, 'base64') from purple_sector.laps where team_id = t and id = p_id and not (driver = any (purple_sector.hidden(p_code, t))) and not (driver = any (purple_sector.kept(p_code, t, 'detail'))));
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
  if p_driver = any (purple_sector.hidden(p_code, t) || purple_sector.kept(p_code, t, 'live')) then return null; end if;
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
  if p_driver = any (purple_sector.hidden(p_code, t) || purple_sector.kept(p_code, t, 'live')) then return null; end if;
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
    where team_id = t and driver <> p_driver and not (driver = any (purple_sector.hidden(p_code, t))) and not (driver = any (purple_sector.kept(p_code, t, 'live'))) and updated_at > now() - interval '45 seconds'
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
  if p_to = any (purple_sector.hidden(p_pin, t) || purple_sector.kept(p_pin, t, 'live')) then return jsonb_build_object('status', 'off track'); end if;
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
  return coalesce((select jsonb_agg(jsonb_build_object('driver', m.driver, 'data', case when not (m.driver = any (purple_sector.kept(p_code, t, 'notes'))) then m.data else m.data - array['focus', 'goals', 'notes', 'quiz', 'plan'] end,
      'account', a.id is not null, 'keeps', coalesce(to_jsonb(a.keeps), '[]')) order by m.driver)
    from purple_sector.members m left join purple_sector.accounts a on a.team_id = m.team_id and a.driver = m.driver where m.team_id = t and not (m.driver = any (purple_sector.hidden(p_code, t)))), '[]'::jsonb);
end $$;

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
  o := jsonb_build_object('email', a.email, 'name', a.name, 'driver', a.driver, 'owner', a.owner, 'keeps', to_jsonb(a.keeps), 'devices',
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

-- ---- who may call what
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('ps_privacy', 'ps_my_data') or n.nspname = 'purple_sector' and p.proname = 'kept' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ '^purple_sector\.' then execute format('grant execute on function %s to anon, service_role', f); end if;
  end loop;
end $$;
