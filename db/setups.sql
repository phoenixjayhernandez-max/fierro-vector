-- Car setup library. A setup belongs to a driver, and is private until they share it with the people in their space.
create table purple_sector.setups (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  driver text not null,
  title text not null check (length(title) between 1 and 60),
  game text not null check (game in ('LMU', 'ACC', 'AC')),
  track text not null check (length(track) between 1 and 80),
  car text not null check (length(car) between 1 and 80),
  kind text not null check (kind in ('Race', 'Qualifying', 'Wet')),
  notes text not null default '' check (length(notes) <= 500),
  lap_time double precision check (lap_time > 10 and lap_time < 3600),
  shared boolean not null default false,
  file_name text not null check (file_name ~ '^[^/\\:*?"<>|[:cntrl:]]{1,90}\.(svm|json|ini)$' and file_name !~ '\.\.'),
  file text not null check (octet_length(file) between 20 and 65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (team_id, driver) references purple_sector.members (team_id, driver) on update cascade on delete cascade
);
create index setups_team on purple_sector.setups (team_id, driver);
alter table purple_sector.setups enable row level security;
revoke all on purple_sector.setups from public, anon, authenticated;

-- Every call proves who the driver is, so a private setup stays private from friends in the same space.
create function public.ps_setup_list(p_code text, p_driver text, p_pin text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code); s text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_driver, p_pin);
  if s is distinct from 'ok' then return jsonb_build_object('status', s); end if;
  return jsonb_build_object('status', 'ok', 'setups', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'driver', driver,
      'title', title, 'game', game, 'track', track, 'car', car, 'kind', kind, 'notes', notes, 'lap_time', lap_time,
      'shared', shared, 'file_name', file_name, 'updated_at', updated_at) order by updated_at desc)
    from purple_sector.setups where team_id = t and (shared or driver = p_driver)), '[]'));
end $$;

create function public.ps_setup_get(p_code text, p_driver text, p_pin text, p_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code); s text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_driver, p_pin);
  if s is distinct from 'ok' then return jsonb_build_object('status', s); end if;
  return jsonb_build_object('status', 'ok', 'file', (select file from purple_sector.setups
    where team_id = t and id = p_id and (shared or driver = p_driver)));
end $$;

-- p_id null adds one. With an id it changes the driver's own setup, and a null p_file keeps the file already there.
create function public.ps_setup_save(p_code text, p_driver text, p_pin text, p_id uuid, p_data jsonb, p_file_name text, p_file text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code); s text; r uuid; ext text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_driver, p_pin);
  if s is distinct from 'ok' then return jsonb_build_object('status', s); end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad setup'; end if;
  ext := case p_data->>'game' when 'LMU' then '.svm' when 'ACC' then '.json' when 'AC' then '.ini' end;
  if ext is null or (p_file_name is not null and right(p_file_name, length(ext)) <> ext) then raise exception 'wrong file for this game'; end if;
  if (p_file is null) <> (p_file_name is null) then raise exception 'no file'; end if;
  if p_id is null then
    if p_file is null then raise exception 'no file'; end if;
    perform 1 from purple_sector.teams where id = t for update;
    if (select count(*) from purple_sector.setups where team_id = t) >= 500 then return jsonb_build_object('status', 'full'); end if;
    insert into purple_sector.setups (team_id, driver, title, game, track, car, kind, notes, lap_time, shared, file_name, file)
    values (t, p_driver, trim(p_data->>'title'), p_data->>'game', trim(p_data->>'track'), trim(p_data->>'car'), p_data->>'kind',
      coalesce(p_data->>'notes', ''), (p_data->>'lap_time')::float8, coalesce((p_data->>'shared')::boolean, false), p_file_name, p_file)
    returning id into r;
  else
    update purple_sector.setups set title = trim(p_data->>'title'), game = p_data->>'game', track = trim(p_data->>'track'),
      car = trim(p_data->>'car'), kind = p_data->>'kind', notes = coalesce(p_data->>'notes', ''), lap_time = (p_data->>'lap_time')::float8,
      shared = coalesce((p_data->>'shared')::boolean, false),
      file_name = coalesce(p_file_name, file_name), file = coalesce(p_file, file), updated_at = now()
    where team_id = t and id = p_id and driver = p_driver and (p_file is not null or right(file_name, length(ext)) = ext) returning id into r;
    if r is null then return jsonb_build_object('status', 'gone'); end if;
  end if;
  return jsonb_build_object('status', 'ok', 'id', r);
end $$;

create function public.ps_setup_delete(p_code text, p_driver text, p_pin text, p_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare t uuid := purple_sector.team_for(p_code); s text;
begin
  if t is null then raise exception 'bad team code' using errcode = '28000'; end if;
  s := purple_sector.check_pin(t, p_driver, p_pin);
  if s is distinct from 'ok' then return jsonb_build_object('status', s); end if;
  delete from purple_sector.setups where team_id = t and id = p_id and driver = p_driver;
  return jsonb_build_object('status', case when found then 'ok' else 'gone' end);
end $$;

revoke all on function public.ps_setup_list(text,text,text), public.ps_setup_get(text,text,text,uuid),
  public.ps_setup_save(text,text,text,uuid,jsonb,text,text), public.ps_setup_delete(text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.ps_setup_list(text,text,text), public.ps_setup_get(text,text,text,uuid),
  public.ps_setup_save(text,text,text,uuid,jsonb,text,text), public.ps_setup_delete(text,text,text,uuid) to anon, service_role;
