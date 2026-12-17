begin;

create or replace function public.save_layout_decoration(
  target_project uuid, target_revision uuid, expected_version uuid, layout_decoration jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  project_org uuid;
  current_version uuid;
  next_version uuid := gen_random_uuid();
  asset jsonb;
  grass jsonb;
  grass_polygon extensions.geometry;
  marking jsonb;
  label jsonb;
  point jsonb;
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
    or octet_length(layout_decoration::text) > 72000
    or jsonb_typeof(layout_decoration->'automaticTrees') is distinct from 'boolean'
    or jsonb_typeof(layout_decoration->'placed') is distinct from 'array'
    or layout_decoration - array['automaticTrees','treeDensity','placed','automaticRoadMarkings','roadMarkings','roadLabels','roadsideTreeEdits','grassAreas'] <> '{}'::jsonb
    or (layout_decoration ? 'roadsideTreeEdits'
      and jsonb_typeof(layout_decoration->'roadsideTreeEdits') is distinct from 'object')
    or (layout_decoration ? 'automaticRoadMarkings'
      and jsonb_typeof(layout_decoration->'automaticRoadMarkings') is distinct from 'boolean')
    or (layout_decoration ? 'roadMarkings'
      and jsonb_typeof(layout_decoration->'roadMarkings') is distinct from 'array')
    or (layout_decoration ? 'roadLabels'
      and jsonb_typeof(layout_decoration->'roadLabels') is distinct from 'array')
    or (layout_decoration ? 'treeDensity'
      and coalesce(layout_decoration->>'treeDensity', '') not in ('sparse','standard','dense')) then
    raise exception 'Invalid asset layout' using errcode = '22023';
  end if;
  if jsonb_array_length(layout_decoration->'placed') > 120 then
    raise exception 'Too many placed assets' using errcode = '22023';
  end if;
  if layout_decoration ? 'roadsideTreeEdits' then
    if (select count(*) from jsonb_each(layout_decoration->'roadsideTreeEdits')) > 240
      or exists (
        select 1 from jsonb_each(layout_decoration->'roadsideTreeEdits') as edit(key, value)
        where edit.key !~ '^(0|[1-9][0-9]{0,3})$'
          or case when jsonb_typeof(edit.value) is distinct from 'number' then true
            else edit.value::numeric <> 0 and edit.value::numeric not between 0.5 and 2 end
      ) then
      raise exception 'Invalid roadside tree edit' using errcode = '22023';
    end if;
  end if;
  for asset in select value from jsonb_array_elements(layout_decoration->'placed') loop
    if jsonb_typeof(asset) is distinct from 'object'
      or asset - array['id','kind','x','y','rotation','scale','treeRowId'] <> '{}'::jsonb
      or coalesce(asset->>'kind', '') not in ('tree','oak','shrub','periwinkle','dandelion','gate','sign')
      or coalesce(asset->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or (asset ? 'treeRowId' and (
        asset->>'kind' <> 'tree' or coalesce(asset->>'treeRowId','')
          !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      ))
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
  if layout_decoration ? 'grassAreas' then
    if jsonb_typeof(layout_decoration->'grassAreas') is distinct from 'array'
      or jsonb_array_length(layout_decoration->'grassAreas') > 16 then
      raise exception 'Invalid grass area' using errcode = '22023';
    end if;
    for grass in select value from jsonb_array_elements(layout_decoration->'grassAreas') loop
      if jsonb_typeof(grass) is distinct from 'object'
        or grass - array['id','ring'] <> '{}'::jsonb
        or coalesce(grass->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or jsonb_typeof(grass->'ring') is distinct from 'array'
        or jsonb_array_length(grass->'ring') not between 4 and 65 then
        raise exception 'Invalid grass area' using errcode = '22023';
      end if;
      grass_polygon := private.layout_polygon(grass->'ring');
      if not extensions.st_isvalid(grass_polygon, 0) or extensions.st_area(grass_polygon) <= 0 then
        raise exception 'Invalid grass area' using errcode = '22023';
      end if;
    end loop;
    if (select count(distinct value->>'id') from jsonb_array_elements(layout_decoration->'grassAreas'))
      <> jsonb_array_length(layout_decoration->'grassAreas') then
      raise exception 'Invalid grass area' using errcode = '22023';
    end if;
  end if;
  if layout_decoration ? 'roadMarkings' then
    if jsonb_array_length(layout_decoration->'roadMarkings') > 24 then
      raise exception 'Too many road markings' using errcode = '22023';
    end if;
    for marking in select value from jsonb_array_elements(layout_decoration->'roadMarkings') loop
      if jsonb_typeof(marking) is distinct from 'object'
        or marking - array['id','points'] <> '{}'::jsonb
        or coalesce(marking->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or jsonb_typeof(marking->'points') is distinct from 'array' then
        raise exception 'Invalid road marking' using errcode = '22023';
      end if;
      if jsonb_array_length(marking->'points') not between 2 and 24 then
        raise exception 'Invalid marking length' using errcode = '22023';
      end if;
      for point in select value from jsonb_array_elements(marking->'points') loop
        if jsonb_typeof(point) is distinct from 'array' then
          raise exception 'Invalid marking point' using errcode = '22023';
        end if;
        if jsonb_array_length(point) <> 2
          or jsonb_typeof(point->0) is distinct from 'number'
          or jsonb_typeof(point->1) is distinct from 'number' then
          raise exception 'Invalid marking point' using errcode = '22023';
        end if;
        if (point->>0)::numeric not between -1e7 and 1e7
          or (point->>1)::numeric not between -1e7 and 1e7 then
          raise exception 'Invalid marking position' using errcode = '22023';
        end if;
      end loop;
      if exists (
        select 1 from (
          select value, lag(value) over (order by ordinality) as previous
          from jsonb_array_elements(marking->'points') with ordinality
        ) as marking_points where value = previous
      ) then
        raise exception 'Adjacent marking points must be different' using errcode = '22023';
      end if;
      if not exists (
        select 1 from public.layout_revisions r
        cross join lateral jsonb_array_elements(r.local_features->'features') as feature(value)
        where r.id = target_revision and feature.value->>'kind' = 'road'
          and extensions.st_coveredby(
            extensions.st_setsrid(extensions.st_geomfromgeojson(jsonb_build_object(
              'type', 'LineString', 'coordinates', marking->'points'
            )), 0),
            private.layout_polygon(feature.value->'ring')
          )
      ) then
        raise exception 'Keep each marking inside one road' using errcode = '22023';
      end if;
    end loop;
    if (select count(distinct value->>'id') from jsonb_array_elements(layout_decoration->'roadMarkings'))
      <> jsonb_array_length(layout_decoration->'roadMarkings') then
      raise exception 'Marking identifiers must be unique' using errcode = '22023';
    end if;
  end if;

  if layout_decoration ? 'roadLabels' then
    if jsonb_array_length(layout_decoration->'roadLabels') > 24 then
      raise exception 'Too many road labels' using errcode = '22023';
    end if;
    for label in select value from jsonb_array_elements(layout_decoration->'roadLabels') loop
      if jsonb_typeof(label) is distinct from 'object'
        or label - array['id','roadKey','text','points'] <> '{}'::jsonb
        or coalesce(label->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or jsonb_typeof(label->'roadKey') is distinct from 'string'
        or length(label->>'roadKey') not between 1 and 80
        or jsonb_typeof(label->'text') is distinct from 'string'
        or coalesce(label->>'text','') !~ '^[0-9]{1,3}([.][0-9]{1,2})? (FT|M)$'
        or jsonb_typeof(label->'points') is distinct from 'array' then
        raise exception 'Invalid road label' using errcode = '22023';
      end if;
      if split_part(label->>'text',' ',1)::numeric <= 0
        or jsonb_array_length(label->'points') <> 2
        or label->'points'->0 = label->'points'->1 then
        raise exception 'Invalid road label width or direction' using errcode = '22023';
      end if;
      for point in select value from jsonb_array_elements(label->'points') loop
        if jsonb_typeof(point) is distinct from 'array' then
          raise exception 'Invalid road label point' using errcode = '22023';
        end if;
        if jsonb_array_length(point) <> 2
          or jsonb_typeof(point->0) is distinct from 'number'
          or jsonb_typeof(point->1) is distinct from 'number' then
          raise exception 'Invalid road label point' using errcode = '22023';
        end if;
        if (point->>0)::numeric not between -1e7 and 1e7
          or (point->>1)::numeric not between -1e7 and 1e7 then
          raise exception 'Invalid road label position' using errcode = '22023';
        end if;
      end loop;
      if not exists (
        select 1 from public.layout_revisions r
        cross join lateral jsonb_array_elements(r.local_features->'features') as feature(value)
        where r.id = target_revision and feature.value->>'kind' = 'road'
          and feature.value->>'key' = label->>'roadKey'
          and extensions.st_coveredby(
            extensions.st_setsrid(extensions.st_geomfromgeojson(jsonb_build_object(
              'type', 'LineString', 'coordinates', label->'points'
            )), 0),
            private.layout_polygon(feature.value->'ring')
          )
      ) then
        raise exception 'Keep each label inside its road' using errcode = '22023';
      end if;
    end loop;
    if (select count(distinct value->>'id') from jsonb_array_elements(layout_decoration->'roadLabels'))
      <> jsonb_array_length(layout_decoration->'roadLabels') then
      raise exception 'Road label identifiers must be unique' using errcode = '22023';
    end if;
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

commit;
