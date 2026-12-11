begin;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

-- Coordinates remain local planar values (SRID 0), never longitude/latitude or survey area.
create function private.layout_polygon(ring jsonb) returns extensions.geometry
language plpgsql immutable set search_path='' as $$
declare point jsonb; count integer;
begin
  if jsonb_typeof(ring) is distinct from 'array' then raise exception 'Polygon ring must be an array' using errcode='22023'; end if;
  count:=jsonb_array_length(ring);
  if count<4 or count>1001 or ring->0<>ring->(count-1) then raise exception 'Polygon ring must be bounded and closed' using errcode='22023'; end if;
  for point in select value from jsonb_array_elements(ring) loop
    if jsonb_typeof(point) is distinct from 'array' or jsonb_array_length(point)<>2 then raise exception 'Expected XY point' using errcode='22023'; end if;
    if jsonb_typeof(point->0) is distinct from 'number' or jsonb_typeof(point->1) is distinct from 'number' or
      abs((point->>0)::numeric)>10000000 or abs((point->>1)::numeric)>10000000 then raise exception 'Invalid local coordinates' using errcode='22023'; end if;
  end loop;
  return extensions.st_setsrid(extensions.st_geomfromgeojson(jsonb_build_object('type','Polygon','coordinates',jsonb_build_array(ring))),0);
end;
$$;
create function private.validate_layout(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='15s' as $$
declare item jsonb; g extensions.geometry; ga extensions.geometry; gb extensions.geometry;
  objects jsonb; a jsonb; b jsonb; bounds extensions.geometry;
  errors jsonb:='[]'; warnings jsonb:='["Geographic alignment is pending. Review source areas independently of display geometry."]';
  points integer:=0; count integer;
begin
  if payload is null or octet_length(payload::text)>750000 or payload->>'format' is distinct from 'apexplot-layout-v1' or
    payload->>'coordinates' is distinct from 'local' or payload->>'unit' not in ('pdf_points','metres','feet') or payload->>'y_axis' not in ('up','down') or
    payload->>'unit' is null or payload->>'y_axis' is null or char_length(coalesce(payload->>'title','')) not between 2 and 160 or
    char_length(coalesce(payload->>'notes',''))>4000 or jsonb_typeof(payload->'plots') is distinct from 'array' or jsonb_typeof(payload->'features') is distinct from 'array'
    then raise exception 'Invalid prepared layout format' using errcode='22023'; end if;
  count:=jsonb_array_length(payload->'plots');
  if count<1 or count>500 or jsonb_array_length(payload->'features')>100 then raise exception 'Layout feature limit exceeded' using errcode='22023'; end if;
  if (select count(distinct value->>'key') from jsonb_array_elements(payload->'plots'))<>count or
    (select count(distinct lower(trim(value->>'label'))) from jsonb_array_elements(payload->'plots'))<>count then
    raise exception 'Duplicate plot keys or labels' using errcode='22023'; end if;
  if (select count(*) from jsonb_array_elements(payload->'features') where value->>'kind'='boundary')>1 then raise exception 'Use one boundary polygon' using errcode='22023'; end if;
  if (select count(distinct value->>'key') from jsonb_array_elements(payload->'features'))<>jsonb_array_length(payload->'features') then raise exception 'Duplicate site feature keys' using errcode='22023'; end if;
  objects:=(select jsonb_agg(value || jsonb_build_object('object_kind','plot')) from jsonb_array_elements(payload->'plots')) || (select coalesce(jsonb_agg(value || jsonb_build_object('object_kind','feature')),'[]') from jsonb_array_elements(payload->'features'));
  for item in select value from jsonb_array_elements(objects) loop
    if item->>'key' is null or item->>'key' !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' or char_length(trim(coalesce(item->>'label',''))) not between 1 and 80 then
      raise exception 'Invalid feature key/label' using errcode='22023'; end if;
    if item->>'object_kind'='plot' then
      if item->>'kind' is null or item->>'kind' not in ('plot','group') or item->>'area_unit' is null or item->>'area_unit' not in ('sq_ft','sq_yd','sq_m') or
        char_length(coalesce(item->>'note',''))>1000 then raise exception 'Invalid plot attributes' using errcode='22023'; end if;
      if item->'source_area' is null or (jsonb_typeof(item->'source_area') not in ('number','null')) then raise exception 'Invalid source area' using errcode='22023'; end if;
      if jsonb_typeof(item->'source_area')='number' and ((item->>'source_area')::numeric<=0 or (item->>'source_area')::numeric>1000000000000) then raise exception 'Invalid source area' using errcode='22023'; end if;
      if jsonb_typeof(item->'aliases') is distinct from 'array' or jsonb_array_length(item->'aliases')>20 or exists(select 1 from jsonb_array_elements(item->'aliases') v where jsonb_typeof(v) is distinct from 'string' or char_length(v#>>'{}') not between 1 and 80) then raise exception 'Invalid aliases' using errcode='22023'; end if;
      if item->>'source_area' is null then warnings:=warnings || jsonb_build_array('Missing source area: '||(item->>'label')); end if;
    elsif item->>'kind' is null or item->>'kind' not in ('road','amenity','boundary') then raise exception 'Invalid site feature kind' using errcode='22023'; end if;
    g:=private.layout_polygon(item->'ring'); points:=points+extensions.st_npoints(g);
    if points>20000 then raise exception 'Too many vertices' using errcode='22023'; end if;
    if not extensions.st_isvalid(g,0) or extensions.st_area(g)<=0 then
      errors:=errors||jsonb_build_array((item->>'label')||': '||extensions.st_isvalidreason(g));
    elsif item->>'kind'='boundary' and item->>'object_kind' is distinct from 'plot' then bounds:=g; end if;
  end loop;
  if not exists(select 1 from jsonb_array_elements(payload->'features') f where f->>'kind'='boundary') then
    warnings:=warnings||'["Project boundary not supplied; current phase extent still needs review."]'::jsonb;
  end if;
  -- Avoid topology operations on invalid rings; their error report already blocks plan approval.
  if jsonb_array_length(errors)=0 then
    for a in select value from jsonb_array_elements(payload->'plots') loop
      ga:=private.layout_polygon(a->'ring');
      if bounds is not null and not extensions.st_coveredby(ga,bounds) then errors:=errors||jsonb_build_array('Plot outside boundary: '||(a->>'label')); end if;
      for b in select value from jsonb_array_elements(payload->'plots') where value->>'key'>a->>'key' loop
        gb:=private.layout_polygon(b->'ring');
        if extensions.st_intersects(ga,gb) and extensions.st_relate(ga,gb,'T********') then errors:=errors||jsonb_build_array('Plots overlap: '||(a->>'label')||' / '||(b->>'label')); end if;
      end loop;
      for b in select value from jsonb_array_elements(payload->'features') where value->>'kind'='road' loop
        gb:=private.layout_polygon(b->'ring');
        if extensions.st_intersects(ga,gb) and extensions.st_relate(ga,gb,'T********') then errors:=errors||jsonb_build_array('Plot intersects road: '||(a->>'label')||' / '||(b->>'label')); end if;
      end loop;
      if jsonb_array_length(errors)>200 then errors:=errors||'["Additional issues omitted; correct this layout before importing again."]'::jsonb; exit; end if;
    end loop;
  end if;
  return jsonb_build_object('errors',errors,'warnings',warnings,'plot_count',count,'vertex_count',points,'validator','postgis-local-v1');
end;
$$;
revoke all on function private.layout_polygon(jsonb),private.validate_layout(jsonb) from public,anon,authenticated;
commit;
