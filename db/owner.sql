-- Problem reports and the owner page. Run after schema.sql and setups.sql.
create table purple_sector.problems (
  place text not null check (length(place) between 1 and 40),
  what text not null check (length(what) between 1 and 160),
  version text not null check (length(version) between 1 and 12),
  times integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (place, what, version)
);
alter table purple_sector.problems enable row level security;
revoke all on purple_sector.problems from public, anon, authenticated;

-- Anyone can report, because signing in is one of the things that can break. It only ever counts, it can't be read back,
-- and it stops at 200 different problems so nobody can fill the database with it.
create function public.ps_problem(p_where text, p_what text, p_version text) returns void
language plpgsql security definer set search_path to '' as $$
declare w text := left(trim(regexp_replace(coalesce(p_where, ''), '[^A-Za-z0-9_ -]+', '', 'g')), 40);
  m text := left(trim(regexp_replace(regexp_replace(coalesce(p_what, ''), '[^[:space:]@]+@[^[:space:]@]+', '(email)', 'g'), '[[:cntrl:]<>]+', ' ', 'g')), 160);
  v text := left(regexp_replace(coalesce(p_version, ''), '[^A-Za-z0-9.]+', '', 'g'), 12);
begin
  if w = '' or m = '' or v = '' then return; end if;
  update purple_sector.problems set times = least(times + 1, 1000000), last_at = now() where place = w and what = m and version = v;
  if found then return; end if;
  delete from purple_sector.problems where last_at < now() - interval '30 days';
  if (select count(*) from purple_sector.problems) >= 200 then return; end if;
  insert into purple_sector.problems (place, what, version) values (w, m, v) on conflict (place, what, version) do update set times = purple_sector.problems.times + 1, last_at = now();
end $$;

create function public.ps_owner_stats(p_token text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s purple_sector.sessions := purple_sector.session_for(p_token); me purple_sector.accounts; t uuid;
begin
  select * into me from purple_sector.accounts where id = s.account_id and owner;
  if me.id is null or me.team_id is null then raise exception 'signed out' using errcode = '28000'; end if;
  t := me.team_id;
  return jsonb_build_object(
    'accounts', (select count(*) from purple_sector.accounts where team_id = t),
    'new_week', (select count(*) from purple_sector.accounts where team_id = t and created_at > now() - interval '7 days'),
    'waiting', (select count(*) from purple_sector.accounts where team_id is null and asked_team = t),
    'active_week', (select count(distinct a.id) from purple_sector.accounts a join purple_sector.sessions x on x.account_id = a.id where a.team_id = t and x.last_at > now() - interval '7 days'),
    'laps', (select count(*) from purple_sector.laps where team_id = t),
    'laps_week', (select count(*) from purple_sector.laps where team_id = t and updated_at > now() - interval '7 days'),
    'lap_bytes', (select coalesce(sum(octet_length(data)), 0) from purple_sector.laps where team_id = t),
    'setups', (select count(*) from purple_sector.setups where team_id = t),
    'db_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'drivers', coalesce((select jsonb_agg(jsonb_build_object('driver', d.driver, 'laps', (select count(*) from purple_sector.laps l where l.team_id = t and l.driver = d.driver),
        'last_lap', (select max(updated_at) from purple_sector.laps l where l.team_id = t and l.driver = d.driver),
        'account', exists (select 1 from purple_sector.accounts a where a.team_id = t and a.driver = d.driver)) order by d.driver)
      from (select driver from purple_sector.laps where team_id = t union select driver from purple_sector.members where team_id = t) d), '[]'),
    'problems', coalesce((select jsonb_agg(jsonb_build_object('where', place, 'what', what, 'version', version, 'times', times, 'last_at', last_at))
      from (select * from purple_sector.problems where last_at > now() - interval '30 days' order by last_at desc limit 25) p), '[]'));
end $$;

revoke all on function public.ps_problem(text, text, text), public.ps_owner_stats(text) from public, anon, authenticated;
grant execute on function public.ps_problem(text, text, text), public.ps_owner_stats(text) to anon, service_role;
