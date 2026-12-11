begin;

create table public.layout_decorations (
  revision_id uuid primary key references public.layout_revisions(id) on delete cascade,
  version uuid not null default gen_random_uuid(),
  decoration jsonb not null
);
alter table public.layout_decorations enable row level security;
revoke all on public.layout_decorations from public, anon, authenticated;
grant select on public.layout_decorations to authenticated;
create policy layout_decorations_read on public.layout_decorations for select to authenticated
  using (exists (
    select 1 from public.layout_revisions r where r.id = revision_id
      and private.can_access_organisation(r.organisation_id)
  ));

create function public.save_layout_decoration(
  target_project uuid, target_revision uuid, expected_version uuid, layout_decoration jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  project_org uuid;
  current_version uuid;
  next_version uuid := gen_random_uuid();
  asset jsonb;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform operator access required' using errcode = '42501';
  end if;
  select p.organisation_id into project_org from public.projects p
    where p.id = target_project for update;
  if not found or not exists (
    select 1 from public.layout_revisions r
    where r.id = target_revision and r.project_id = target_project
      and r.status in ('ready_for_review', 'reviewed')
      and jsonb_array_length(r.validation_report->'errors') = 0
  ) then
    raise exception 'Choose an available layout revision' using errcode = '22023';
  end if;

  select d.version into current_version from public.layout_decorations d
    where d.revision_id = target_revision;
  if current_version is distinct from expected_version then
    raise exception 'The asset layout changed. Reload it before saving.' using errcode = '40001';
  end if;
  if jsonb_typeof(layout_decoration) is distinct from 'object'
    or octet_length(layout_decoration::text) > 16000
    or jsonb_typeof(layout_decoration->'automaticTrees') is distinct from 'boolean'
    or jsonb_typeof(layout_decoration->'placed') is distinct from 'array'
    or layout_decoration - array['automaticTrees','placed'] <> '{}'::jsonb then
    raise exception 'Invalid asset layout' using errcode = '22023';
  end if;
  if jsonb_array_length(layout_decoration->'placed') > 60 then
    raise exception 'Too many placed assets' using errcode = '22023';
  end if;
  for asset in select value from jsonb_array_elements(layout_decoration->'placed') loop
    if jsonb_typeof(asset) is distinct from 'object'
      or asset - array['id','kind','x','y','rotation','scale'] <> '{}'::jsonb
      or coalesce(asset->>'kind', '') not in ('tree','gate','sign')
      or coalesce(asset->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or jsonb_typeof(asset->'x') is distinct from 'number'
      or jsonb_typeof(asset->'y') is distinct from 'number'
      or jsonb_typeof(asset->'rotation') is distinct from 'number'
      or jsonb_typeof(asset->'scale') is distinct from 'number' then
      raise exception 'Invalid placed asset' using errcode = '22023';
    end if;
    if (asset->>'x')::numeric not between -1e7 and 1e7
      or (asset->>'y')::numeric not between -1e7 and 1e7
      or (asset->>'rotation')::numeric not between -180 and 180
      or (asset->>'scale')::numeric not between 0.5 and 2 then
      raise exception 'Invalid asset position or size' using errcode = '22023';
    end if;
  end loop;
  if (select count(distinct value->>'id') from jsonb_array_elements(layout_decoration->'placed'))
    <> jsonb_array_length(layout_decoration->'placed') then
    raise exception 'Asset identifiers must be unique' using errcode = '22023';
  end if;
  insert into public.layout_decorations (revision_id, version, decoration)
    values (target_revision, next_version, layout_decoration)
    on conflict (revision_id) do update
      set version = excluded.version, decoration = excluded.decoration;
  insert into private.access_events (actor_id, organisation_id, action, target_id)
    values (auth.uid(), project_org, 'layout_decoration_saved', target_revision);
  return next_version;
end;
$$;
revoke all on function public.save_layout_decoration(uuid,uuid,uuid,jsonb)
  from public, anon, authenticated;
grant execute on function public.save_layout_decoration(uuid,uuid,uuid,jsonb) to authenticated;

create function private.snapshot_layout_decoration() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  saved jsonb;
begin
  -- Republishing dimensions alone preserves the existing edition's styling.
  if new.snapshot#>>'{_request,kind}' = 'plot_dimensions' then return new; end if;
  select d.decoration into saved from public.layout_decorations d where d.revision_id = new.revision_id;
  if found then
    new.snapshot := jsonb_set(new.snapshot, '{data,layoutDecoration}', saved);
  end if;
  return new;
end;
$$;
revoke all on function private.snapshot_layout_decoration() from public, anon, authenticated;
create trigger snapshot_layout_decoration before insert on public.project_publications
  for each row execute function private.snapshot_layout_decoration();
commit;
