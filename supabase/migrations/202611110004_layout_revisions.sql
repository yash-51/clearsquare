begin;
alter table public.project_files add constraint project_files_project_identity unique(organisation_id,project_id,id);
create table public.layout_revisions (
  id uuid primary key default gen_random_uuid(), organisation_id uuid not null, project_id uuid not null,
  foreign key(organisation_id,project_id) references public.projects(organisation_id,id),
  source_file_id uuid not null,
  foreign key(organisation_id,project_id,source_file_id) references public.project_files(organisation_id,project_id,id),
  revision_number integer not null check(revision_number>0),
  import_key uuid not null, local_features jsonb not null,
  validation_report jsonb not null,
  status text not null check(status in ('needs_correction','ready_for_review','reviewed','rejected')),
  alignment_status text not null default 'pending' check(alignment_status='pending'),
  prepared_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id), reviewed_at timestamptz, review_note text not null default '' check(char_length(review_note)<=2000),
  unique(project_id,revision_number), unique(project_id,import_key), unique(organisation_id,project_id,id)
);
create table public.plots (
  id uuid primary key default gen_random_uuid(), organisation_id uuid not null, project_id uuid not null,
  foreign key(organisation_id,project_id) references public.projects(organisation_id,id),
  external_key text not null check(external_key ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'),
  created_at timestamptz not null default now(), retired_at timestamptz,
  unique(project_id,external_key), unique(organisation_id,project_id,id)
);
create table public.plot_geometries (
  organisation_id uuid not null, project_id uuid not null, plot_id uuid not null, layout_revision_id uuid not null,
  foreign key(organisation_id,project_id,plot_id) references public.plots(organisation_id,project_id,id),
  foreign key(organisation_id,project_id,layout_revision_id) references public.layout_revisions(organisation_id,project_id,id),
  label text not null check(char_length(trim(label)) between 1 and 80), kind text not null check(kind in ('plot','group')),
  aliases jsonb not null default '[]', source_area numeric check(source_area>0 and source_area<=1000000000000),
  area_unit text not null check(area_unit in ('sq_ft','sq_yd','sq_m')),
  note text not null default '', local_geometry jsonb not null,
  primary key(layout_revision_id,plot_id)
);
create index layout_revisions_project_idx on public.layout_revisions(project_id,revision_number desc);
create index plot_geometries_plot_idx on public.plot_geometries(plot_id);
alter table public.layout_revisions enable row level security;
alter table public.plots enable row level security;
alter table public.plot_geometries enable row level security;
revoke all on public.layout_revisions,public.plots,public.plot_geometries from anon,authenticated;
grant select on public.layout_revisions,public.plots,public.plot_geometries to authenticated;
create policy layout_read on public.layout_revisions for select to authenticated using(
  private.can_manage_organisation(organisation_id) or (status='reviewed' and private.can_access_organisation(organisation_id)));
create policy plots_read on public.plots for select to authenticated using(private.can_access_organisation(organisation_id));
create policy geometries_read on public.plot_geometries for select to authenticated using(exists(
  select 1 from public.layout_revisions r where r.id=layout_revision_id));

-- Mutation functions enforce identity, scope and immutability even for direct Data API calls.
-- The authoritative validator is installed in the next migration; until then imports fail closed.
create function public.import_layout(target_project uuid,source_file uuid,payload jsonb,request_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare org uuid; existing public.layout_revisions; report jsonb; rid uuid; plot_item jsonb; pid uuid; number integer;
begin
  if not private.is_platform_admin() then raise exception 'Platform operator access required' using errcode='42501'; end if;
  select organisation_id into org from public.projects where id=target_project for update;
  if not found or request_key is null then raise exception 'Invalid project/import key' using errcode='22023'; end if;
  select * into existing from public.layout_revisions where project_id=target_project and import_key=request_key;
  if found then
    if existing.local_features<>payload or existing.source_file_id<>source_file then raise exception 'Import key already used for different content' using errcode='22023'; end if;
    return existing.id;
  end if;
  perform 1 from public.project_files where id=source_file and project_id=target_project and organisation_id=org
    and kind='source' and upload_status='ready' and archived_at is null for share;
  if not found then raise exception 'Choose a completed source file in this project' using errcode='22023'; end if;
  report:=private.validate_layout(payload);
  select coalesce(max(revision_number),0)+1 into number from public.layout_revisions where project_id=target_project;
  insert into public.layout_revisions(organisation_id,project_id,source_file_id,revision_number,import_key,local_features,validation_report,status,prepared_by)
    values(org,target_project,source_file,number,request_key,payload,report,
      case when jsonb_array_length(report->'errors')=0 then 'ready_for_review' else 'needs_correction' end,auth.uid()) returning id into rid;
  for plot_item in select value from jsonb_array_elements(payload->'plots') loop
    insert into public.plots(organisation_id,project_id,external_key) values(org,target_project,plot_item->>'key')
      on conflict(project_id,external_key) do nothing;
    select id into pid from public.plots where project_id=target_project and external_key=plot_item->>'key';
    insert into public.plot_geometries(organisation_id,project_id,plot_id,layout_revision_id,label,kind,aliases,source_area,area_unit,note,local_geometry)
      values(org,target_project,pid,rid,trim(plot_item->>'label'),plot_item->>'kind',coalesce(plot_item->'aliases','[]'),
        (plot_item->>'source_area')::numeric,plot_item->>'area_unit',coalesce(plot_item->>'note',''),plot_item->'ring');
  end loop;
  insert into private.access_events(actor_id,organisation_id,action,target_id) values(auth.uid(),org,'layout_imported',rid);
  return rid;
end;
$$;
create function public.review_layout(revision_id uuid,approve boolean,note text) returns void
language plpgsql security definer set search_path='' as $$
declare r public.layout_revisions;
begin
  select * into r from public.layout_revisions where id=revision_id for update;
  if not found or not private.can_manage_organisation(r.organisation_id) then raise exception 'Project manager access required' using errcode='42501'; end if;
  if approve is null or note is null or char_length(note)>2000 then raise exception 'Invalid review' using errcode='22023'; end if;
  if r.status not in ('ready_for_review','needs_correction') then raise exception 'This revision is already reviewed' using errcode='22023'; end if;
  if approve and (r.status<>'ready_for_review' or jsonb_array_length(r.validation_report->'errors')<>0) then raise exception 'Resolve layout errors before approval' using errcode='22023'; end if;
  if not approve and char_length(trim(note))<3 then raise exception 'Give a reason for requesting corrections' using errcode='22023'; end if;
  if approve then
    perform 1 from public.project_files where id=r.source_file_id and archived_at is null and upload_status='ready' for share;
    if not found then raise exception 'Source file is no longer available' using errcode='22023'; end if;
  end if;
  update public.layout_revisions set status=case when approve then 'reviewed' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_note=trim(note) where id=revision_id;
  insert into private.access_events(actor_id,organisation_id,action,target_id)
    values(auth.uid(),r.organisation_id,case when approve then 'layout_plan_reviewed' else 'layout_corrections_requested' end,revision_id);
end;
$$;
revoke all on function public.import_layout(uuid,uuid,jsonb,uuid),public.review_layout(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.import_layout(uuid,uuid,jsonb,uuid),public.review_layout(uuid,boolean,text) to authenticated;
commit;
