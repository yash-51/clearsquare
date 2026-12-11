begin;

create table private.crystal_city_phase_two_placement (
  project_id uuid primary key references public.projects(id) on delete cascade,
  revision_id uuid not null references public.layout_revisions(id) on delete cascade,
  transform jsonb not null,
  version integer not null check (version > 0)
);
alter table private.crystal_city_phase_two_placement enable row level security;
revoke all on private.crystal_city_phase_two_placement from public, anon, authenticated;

create function public.published_phase_two_placement(public_key uuid, edition_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('transform', a.transform, 'version', a.version)
  from public.projects p
  join public.project_publication_state s on s.project_id = p.id
  join public.project_publications b on b.id = s.publication_id
  join private.crystal_city_phase_two_placement a on a.project_id = p.id and a.revision_id = b.revision_id
  where p.public_id = public_key and b.id = edition_id
    and p.id = '8b331a75-e4ec-4758-bd6e-1425d68d8341'
    and b.revision_id = 'e9fcb6a5-c761-448c-ba52-117679edb5ba'
    and jsonb_typeof(b.snapshot->'placement') = 'object';
$$;

create function public.save_phase_two_placement(
  public_key uuid, edition_id uuid, expected_version integer, new_transform jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare target_project uuid; target_revision uuid; next_version integer;
begin
  if not private.is_platform_admin() then
    raise exception 'Only platform admins can adjust the live map' using errcode='42501';
  end if;
  if expected_version is null or expected_version < 0
    or jsonb_typeof(new_transform) is distinct from 'object'
    or jsonb_typeof(new_transform->'longitude') is distinct from 'number'
    or jsonb_typeof(new_transform->'latitude') is distinct from 'number'
    or jsonb_typeof(new_transform->'rotation') is distinct from 'number'
    or jsonb_typeof(new_transform->'span_metres') is distinct from 'number'
  then raise exception 'Invalid phase placement' using errcode='22023'; end if;
  if (new_transform->>'longitude')::numeric not between 73.947 and 73.954
    or (new_transform->>'latitude')::numeric not between 18.449 and 18.456
    or (new_transform->>'rotation')::numeric not between -180 and 180
    or (new_transform->>'span_metres')::numeric not between 40 and 250
  then raise exception 'Placement is outside the Crystal City map' using errcode='22023'; end if;
  select p.id, b.revision_id into target_project, target_revision
  from public.projects p join public.project_publication_state s on s.project_id = p.id
  join public.project_publications b on b.id = s.publication_id
  where p.public_id = public_key and b.id = edition_id
    and p.id = '8b331a75-e4ec-4758-bd6e-1425d68d8341'
    and b.revision_id = 'e9fcb6a5-c761-448c-ba52-117679edb5ba'
    and jsonb_typeof(b.snapshot->'placement') = 'object'
  for update of s;
  if target_project is null then
    raise exception 'Publication changed. Reload the map.' using errcode='40001';
  end if;
  new_transform := jsonb_build_object('longitude', new_transform->'longitude',
    'latitude', new_transform->'latitude', 'rotation', new_transform->'rotation',
    'span_metres', new_transform->'span_metres');
  if expected_version = 0 then
    insert into private.crystal_city_phase_two_placement(project_id, revision_id, transform, version)
    values (target_project, target_revision, new_transform, 1)
    on conflict (project_id) do nothing returning version into next_version;
  else
    update private.crystal_city_phase_two_placement
    set transform = new_transform, version = version + 1
    where project_id = target_project and revision_id = target_revision and version = expected_version
    returning version into next_version;
  end if;
  if next_version is null then
    raise exception 'Placement changed. Reload the map.' using errcode='40001';
  end if;
  insert into private.access_events(actor_id, organisation_id, action, target_id)
    select auth.uid(), organisation_id, 'phase_two_placement_saved', id from public.projects
    where id = target_project;
  return jsonb_build_object('transform', new_transform, 'version', next_version);
end;
$$;

revoke all on function public.published_phase_two_placement(uuid, uuid) from public, anon, authenticated;
grant execute on function public.published_phase_two_placement(uuid, uuid) to anon, authenticated;
revoke all on function public.save_phase_two_placement(uuid, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_phase_two_placement(uuid, uuid, integer, jsonb) to authenticated;

commit;
