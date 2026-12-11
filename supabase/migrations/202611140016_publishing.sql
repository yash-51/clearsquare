begin;
-- Immutable content editions and a versioned pointer. No anonymous table access.
create table public.project_publications (
  id uuid primary key default gen_random_uuid(), organisation_id uuid not null, project_id uuid not null,
  revision_id uuid not null, request_key uuid not null, created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(), snapshot jsonb not null,
  foreign key(organisation_id,project_id,revision_id) references public.layout_revisions(organisation_id,project_id,id),
  unique(project_id,id), unique(created_by,request_key)
);
create table public.project_publication_state (
  project_id uuid primary key references public.projects(id), organisation_id uuid not null references public.organisations(id),
  publication_id uuid, version integer not null default 0, updated_at timestamptz not null default now(),
  foreign key(project_id,publication_id) references public.project_publications(project_id,id)
);
alter table public.project_publications enable row level security;
alter table public.project_publication_state enable row level security;
revoke all on public.project_publications,public.project_publication_state from public,anon,authenticated;
grant select on public.project_publications,public.project_publication_state to authenticated;
create policy publication_history_read on public.project_publications for select to authenticated using(private.can_access_organisation(organisation_id));
create policy publication_state_read on public.project_publication_state for select to authenticated using(private.can_access_organisation(organisation_id));

create function public.publish_project(target_project uuid,target_revision uuid,expected_version integer,request_id uuid,
  include_location boolean,include_content boolean,include_assets boolean,acknowledged boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.projects; r public.layout_revisions; st public.project_publication_state; saved uuid; content jsonb; placement jsonb; prior public.project_publications;
begin
  select * into p from public.projects where id=target_project for update;
  if auth.uid() is null or p.id is null or not private.can_manage_organisation(p.organisation_id) then raise exception 'Publishing access denied' using errcode='42501'; end if;
  select * into prior from public.project_publications where created_by=auth.uid() and request_key=request_id;
  if found then
    if prior.project_id<>target_project or prior.revision_id<>target_revision or prior.snapshot->'_request' is distinct from jsonb_build_object('version',expected_version,'location',include_location,'content',include_content,'assets',include_assets) then raise exception 'Request already used' using errcode='22023'; end if;
    if not exists(select 1 from public.project_publication_state where project_id=p.id and publication_id=prior.id) then raise exception 'Publication changed. Reload.' using errcode='40001'; end if;
    return prior.id;
  end if;
  if acknowledged is distinct from true or request_id is null or include_location is null or include_content is null or include_assets is null then raise exception 'Review and confirm public content' using errcode='22023'; end if;
  insert into public.project_publication_state(project_id,organisation_id) values(p.id,p.organisation_id) on conflict do nothing;
  select * into st from public.project_publication_state where project_id=p.id for update;
  if expected_version is distinct from st.version then raise exception 'Publication changed. Reload.' using errcode='40001'; end if;
  select * into r from public.layout_revisions where id=target_revision and project_id=p.id;
  if r.id is null or r.status not in ('ready_for_review','reviewed') or jsonb_array_length(r.validation_report->'errors')<>0
    or (select count(*) from public.plot_geometries where layout_revision_id=r.id)<>(r.validation_report->>'plot_count')::integer then raise exception 'Invalid layout for publication' using errcode='22023'; end if;
  if include_location then
    select evidence->'transform' into placement from public.layout_alignment_drafts
      where project_id=p.id and layout_revision_id=r.id and evidence->>'format'='apexplot-visual-placement-v1'
      and evidence->>'confirmed'='true' order by version desc limit 1;
    if placement is null then raise exception 'Save a placement first' using errcode='22023'; end if;
  end if;
  -- Construct the public contract here, never accept an arbitrary client-supplied snapshot.
  content:=jsonb_build_object(
    'project',jsonb_build_object('id',p.id,'name',p.name,'description',p.description,'location_label',p.location_label,
      'contact_name',p.contact_name,'contact_phone',p.contact_phone,'contact_email',p.contact_email,'whatsapp_phone',p.whatsapp_phone,
      'area_unit',p.area_unit,'accent_color',p.accent_color,'perspective_enabled',p.perspective_enabled,
      'highlights',to_jsonb(array_remove(string_to_array(p.highlights,E'\n'),'')),
      'directionsUrl',case when include_location and p.entrance_latitude is not null and p.entrance_longitude is not null then
        'https://www.google.com/maps/dir/?api=1&destination='||p.entrance_latitude||','||p.entrance_longitude else null end),
    'revision',jsonb_build_object('id',r.id,'number',r.revision_number,'status',r.status,'alignment','pending'),
    'coordinates',jsonb_build_object('unit',r.local_features->'unit','yAxis',r.local_features->'y_axis'),
    'features',r.local_features->'features',
    'plots',coalesce((select jsonb_agg(jsonb_build_object('id',g.plot_id,'label',g.label,'aliases',g.aliases,'kind',g.kind,
      'ring',g.local_geometry,'sourceArea',g.source_area,'sourceUnit',g.area_unit,'note','','status','unknown') order by g.label)
      from public.plot_geometries g where g.layout_revision_id=r.id),'[]'::jsonb),
    'amenities',case when include_content then coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'description',a.description,'status',a.status) order by a.name)
      from public.amenities a where a.project_id=p.id and a.is_active),'[]'::jsonb) else '[]'::jsonb end,
    'nearby',case when include_content then coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'name',n.name,'description',n.description,'category',n.category,
      'latitude',case when include_location then n.latitude end,'longitude',case when include_location then n.longitude end,'distance_value',n.distance_value,
      'distance_unit',n.distance_unit,'distance_basis',n.distance_basis) order by n.name)
      from public.nearby_places n where n.project_id=p.id and n.is_active),'[]'::jsonb) else '[]'::jsonb end,
    'assets',case when include_assets then coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'kind',f.kind,'caption',f.caption,'original_name',f.original_name,'mime_type',f.mime_type) order by f.sort_order,f.id)
      from public.project_files f where f.project_id=p.id and f.kind<>'source' and f.publish_requested and f.upload_status='ready' and f.archived_at is null),'[]'::jsonb) else '[]'::jsonb end);
  insert into public.project_publications(organisation_id,project_id,revision_id,created_by,request_key,snapshot)
    values(p.organisation_id,p.id,r.id,auth.uid(),request_id,jsonb_build_object('data',content,'placement',placement,'showPrices',p.show_prices,'_request',jsonb_build_object('version',expected_version,'location',include_location,'content',include_content,'assets',include_assets))) returning id into saved;
  update public.project_publication_state set publication_id=saved,version=version+1,updated_at=clock_timestamp() where project_id=p.id;
  insert into private.access_events(actor_id,organisation_id,action,target_id) values(auth.uid(),p.organisation_id,'project_published',saved);
  return saved;
end;
$$;
create function public.set_project_publication(target_project uuid,target_publication uuid,expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare p public.projects; st public.project_publication_state;
begin
  select * into p from public.projects where id=target_project for update;
  if auth.uid() is null or p.id is null or not private.can_manage_organisation(p.organisation_id) then raise exception 'Publishing access denied' using errcode='42501'; end if;
  select * into st from public.project_publication_state where project_id=p.id for update;
  if st.project_id is null or expected_version is distinct from st.version then raise exception 'Publication changed. Reload.' using errcode='40001'; end if;
  if target_publication is not null and not exists(select 1 from public.project_publications where id=target_publication and project_id=p.id) then raise exception 'Invalid edition' using errcode='22023'; end if;
  update public.project_publication_state set publication_id=target_publication,version=version+1,updated_at=clock_timestamp() where project_id=p.id;
  insert into private.access_events(actor_id,organisation_id,action,target_id) values(auth.uid(),p.organisation_id,case when target_publication is null then 'project_unpublished' else 'publication_restored' end,p.id);
end;
$$;
create function public.published_project(public_key uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select (b.snapshot - '_request') || jsonb_build_object('publicationId',b.id,'publicId',p.public_id,'publishedAt',b.created_at)
    from public.projects p join public.project_publication_state s on s.project_id=p.id
    join public.project_publications b on b.id=s.publication_id where p.public_id=public_key;
$$;
create function public.published_inventory(public_key uuid,edition_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b public.project_publications; visible_prices boolean;
begin
  select pub.* into b from public.projects p join public.project_publication_state s on s.project_id=p.id
    join public.project_publications pub on pub.id=s.publication_id where p.public_id=public_key and pub.id=edition_id;
  if b.id is null then raise exception 'Publication unavailable. Reopen the buyer link.' using errcode='42501'; end if;
  select show_prices and (b.snapshot->>'showPrices')::boolean into visible_prices from public.projects where id=b.project_id;
  return jsonb_build_object('checked_at',statement_timestamp(),'plots',coalesce((select jsonb_agg(jsonb_build_object(
    'id',g.plot_id,'status',coalesce(i.status,'unknown'),'inventory_updated_at',i.updated_at,
    'price_updated_at',case when visible_prices then pr.updated_at end,
    'price',case when visible_prices and pr.amount_paise is not null then jsonb_build_object('amount_paise',pr.amount_paise,'basis',pr.basis) end) order by g.plot_id)
    from public.plot_geometries g left join public.plot_inventory i on i.plot_id=g.plot_id left join public.plot_prices pr on pr.plot_id=g.plot_id
    where g.layout_revision_id=b.revision_id),'[]'::jsonb));
end;
$$;
-- Objects remain in the private bucket. Revocation/archive takes effect on the next request.
create function private.is_published_asset(object_path text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.project_files f join public.project_publication_state s on s.project_id=f.project_id
    join public.project_publications b on b.id=s.publication_id
    where private.file_path(f)=object_path and f.kind<>'source' and f.upload_status='ready' and f.archived_at is null
      and b.snapshot->'data'->'assets' @> jsonb_build_array(jsonb_build_object('id',f.id)));
$$;
create function public.published_asset(public_key uuid,asset_id uuid) returns text language sql stable security definer set search_path='' as $$
  select private.file_path(f) from public.project_files f join public.projects p on p.id=f.project_id
    where p.public_id=public_key and f.id=asset_id and private.is_published_asset(private.file_path(f));
$$;
grant select on storage.objects to anon;
create policy published_file_download on storage.objects for select to anon using(bucket_id='project-files' and private.is_published_asset(name));
revoke all on function public.publish_project(uuid,uuid,integer,uuid,boolean,boolean,boolean,boolean),public.set_project_publication(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.publish_project(uuid,uuid,integer,uuid,boolean,boolean,boolean,boolean),public.set_project_publication(uuid,uuid,integer) to authenticated;
revoke all on function public.published_project(uuid),public.published_inventory(uuid,uuid),public.published_asset(uuid,uuid) from public,anon,authenticated;
grant execute on function public.published_project(uuid),public.published_inventory(uuid,uuid),public.published_asset(uuid,uuid) to anon,authenticated;
commit;
