begin;
create table public.project_files (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  project_id uuid not null,
  foreign key (organisation_id, project_id) references public.projects(organisation_id,id),
  kind text not null check (kind in ('source','photo','document')),
  original_name text not null check (char_length(original_name) between 1 and 180 and original_name !~ '[\x00-\x1F/\\]'),
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp','application/octet-stream','application/dxf')),
  size_bytes bigint not null check (size_bytes between 1 and 20971520),
  caption text not null default '' check (char_length(caption)<=500),
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  publish_requested boolean not null default false,
  upload_status text not null default 'pending' check (upload_status in ('pending','ready','failed')),
  archived_at timestamptz,
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check (kind <> 'source' or not publish_requested),
  check ((kind='photo' and mime_type in ('image/jpeg','image/png','image/webp')) or
    (kind='document' and mime_type='application/pdf') or
    (kind='source' and mime_type in ('application/pdf','application/octet-stream','application/dxf')))
);
create index project_files_project_idx on public.project_files(project_id,created_at);
create function private.file_path(f public.project_files) returns text language sql immutable set search_path='' as $$
  select f.organisation_id::text || '/' || f.project_id::text || '/' || f.id::text;
$$;
create function private.can_read_project_file(object_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.project_files f where private.file_path(f)=object_path
    and f.archived_at is null and (f.upload_status='ready' or private.can_manage_organisation(f.organisation_id))
    and private.can_access_organisation(f.organisation_id)
    and (f.kind<>'source' or private.can_manage_organisation(f.organisation_id)));
$$;
create function private.can_upload_project_file(object_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.project_files f where private.file_path(f)=object_path
    and f.archived_at is null and f.upload_status='pending'
    and private.can_manage_organisation(f.organisation_id));
$$;

alter table public.project_files enable row level security;
revoke all on public.project_files from anon,authenticated;
grant select on public.project_files to authenticated;
grant insert (id,organisation_id,project_id,kind,original_name,mime_type,size_bytes) on public.project_files to authenticated;
grant update (caption,sort_order,publish_requested) on public.project_files to authenticated;
create policy file_read on public.project_files for select to authenticated using (
  private.can_manage_organisation(organisation_id) or
  (private.can_access_organisation(organisation_id) and kind<>'source' and upload_status='ready' and archived_at is null));
create policy file_insert on public.project_files for insert to authenticated with check (
  private.can_manage_organisation(organisation_id) and uploaded_by=auth.uid());
create policy file_edit on public.project_files for update to authenticated using (private.can_manage_organisation(organisation_id)) with check (private.can_manage_organisation(organisation_id));

-- One private bucket. Objects are immutable; replacements get a new file ID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('project-files','project-files',false,20971520,array['application/pdf','image/jpeg','image/png','image/webp','application/octet-stream','application/dxf']);
create policy apexplot_file_upload on storage.objects for insert to authenticated with check (
  bucket_id='project-files' and private.can_upload_project_file(name));
create policy apexplot_file_download on storage.objects for select to authenticated using (
  bucket_id='project-files' and private.can_read_project_file(name));

create function public.complete_project_file(file_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare f public.project_files;
begin
  select * into f from public.project_files where id=file_id for update;
  if not found or not private.can_manage_organisation(f.organisation_id) or f.archived_at is not null then
    raise exception 'File access denied' using errcode='42501';
  end if;
  if not exists(select 1 from storage.objects where bucket_id='project-files' and name=private.file_path(f)
    and (metadata->>'size')::bigint=f.size_bytes and metadata->>'mimetype'=f.mime_type) then
    raise exception 'Upload is incomplete or does not match the file record' using errcode='22023';
  end if;
  if f.upload_status='ready' then return; end if;
  update public.project_files set upload_status='ready' where id=file_id;
  insert into private.access_events(actor_id,organisation_id,action,target_id) values(auth.uid(),f.organisation_id,'file_uploaded',f.id);
end;
$$;
create function public.archive_project_file(file_id uuid, archive boolean) returns void
language plpgsql security definer set search_path='' as $$
declare f public.project_files;
begin
  select * into f from public.project_files where id=file_id for update;
  if not found or not private.can_manage_organisation(f.organisation_id) then raise exception 'File access denied' using errcode='42501'; end if;
  update public.project_files set archived_at=case when archive then now() else null end where id=file_id;
  insert into private.access_events(actor_id,organisation_id,action,target_id) values(auth.uid(),f.organisation_id,case when archive then 'file_archived' else 'file_restored' end,f.id);
end;
$$;

create table public.amenities (
  id uuid primary key default gen_random_uuid(), organisation_id uuid not null, project_id uuid not null,
  foreign key (organisation_id,project_id) references public.projects(organisation_id,id),
  name text not null check(char_length(trim(name)) between 2 and 120),
  description text not null default '' check(char_length(description)<=1000),
  status text not null check(status in ('existing','under_construction','proposed','unconfirmed')),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.nearby_places (
  id uuid primary key default gen_random_uuid(), organisation_id uuid not null, project_id uuid not null,
  foreign key (organisation_id,project_id) references public.projects(organisation_id,id),
  name text not null check(char_length(trim(name)) between 2 and 120),
  description text not null default '' check(char_length(description)<=1000),
  category text not null check(category in ('education','healthcare','transport','shopping','food','other')),
  latitude double precision check(latitude between -90 and 90), longitude double precision check(longitude between -180 and 180),
  distance_value numeric check(distance_value between 0 and 10000),
  distance_unit text check(distance_unit in ('km','m')),
  distance_basis text check(distance_basis in ('road','straight_line','developer_estimate')),
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  check((latitude is null)=(longitude is null)),
  check((distance_value is null and distance_unit is null and distance_basis is null) or
    (distance_value is not null and distance_unit is not null and distance_basis is not null))
);
create index amenities_project_idx on public.amenities(project_id);
create index nearby_places_project_idx on public.nearby_places(project_id);
alter table public.amenities enable row level security;
alter table public.nearby_places enable row level security;
revoke all on public.amenities,public.nearby_places from anon,authenticated;
grant select on public.amenities,public.nearby_places to authenticated;
grant insert (organisation_id,project_id,name,description,status) on public.amenities to authenticated;
grant update (name,description,status,is_active) on public.amenities to authenticated;
grant insert (organisation_id,project_id,name,description,category,latitude,longitude,distance_value,distance_unit,distance_basis) on public.nearby_places to authenticated;
grant update (name,description,category,latitude,longitude,distance_value,distance_unit,distance_basis,is_active) on public.nearby_places to authenticated;
create policy amenities_read on public.amenities for select to authenticated using(private.can_access_organisation(organisation_id));
create policy amenities_insert on public.amenities for insert to authenticated with check(private.can_manage_organisation(organisation_id));
create policy amenities_update on public.amenities for update to authenticated using(private.can_manage_organisation(organisation_id)) with check(private.can_manage_organisation(organisation_id));
create policy nearby_read on public.nearby_places for select to authenticated using(private.can_access_organisation(organisation_id));
create policy nearby_insert on public.nearby_places for insert to authenticated with check(private.can_manage_organisation(organisation_id));
create policy nearby_update on public.nearby_places for update to authenticated using(private.can_manage_organisation(organisation_id)) with check(private.can_manage_organisation(organisation_id));
create trigger amenities_updated before update on public.amenities for each row execute function private.touch_project();
create trigger nearby_updated before update on public.nearby_places for each row execute function private.touch_project();
create function private.audit_project_resource() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into private.access_events(actor_id,organisation_id,action,target_id)
  values(auth.uid(),new.organisation_id,tg_table_name || case when tg_op='INSERT' then '_created' else '_updated' end,new.id);
  return new;
end;
$$;
create trigger file_metadata_audit after insert or update on public.project_files for each row execute function private.audit_project_resource();
create trigger amenities_audit after insert or update on public.amenities for each row execute function private.audit_project_resource();
create trigger nearby_audit after insert or update on public.nearby_places for each row execute function private.audit_project_resource();

revoke all on function private.file_path(public.project_files),private.can_read_project_file(text),private.can_upload_project_file(text),private.audit_project_resource(),public.complete_project_file(uuid),public.archive_project_file(uuid,boolean) from public,anon,authenticated;
grant execute on function private.can_read_project_file(text),private.can_upload_project_file(text),public.complete_project_file(uuid),public.archive_project_file(uuid,boolean) to authenticated;
commit;
