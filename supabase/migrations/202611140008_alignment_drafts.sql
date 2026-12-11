begin;
-- Evidence only: these drafts cannot approve geography, replace source geometry or publish.
create table public.layout_alignment_drafts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null, project_id uuid not null, layout_revision_id uuid not null,
  foreign key(organisation_id,project_id,layout_revision_id)
    references public.layout_revisions(organisation_id,project_id,id),
  version integer not null check(version>0), request_key uuid not null,
  evidence jsonb not null check(octet_length(evidence::text)<=16000),
  prepared_by uuid not null references auth.users(id), created_at timestamptz not null default clock_timestamp(),
  unique(layout_revision_id,version), unique(layout_revision_id,request_key)
);
alter table public.layout_alignment_drafts enable row level security;
revoke all on public.layout_alignment_drafts from public,anon,authenticated;
grant select on public.layout_alignment_drafts to authenticated;
create policy alignment_drafts_read on public.layout_alignment_drafts for select to authenticated
  using(private.can_manage_organisation(organisation_id));

create function public.save_alignment_draft(revision_id uuid,payload jsonb,request_key uuid,expected_draft uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare r public.layout_revisions; prior public.layout_alignment_drafts; latest public.layout_alignment_drafts;
  point jsonb; ref jsonb; item jsonb; vertex integer; result_id uuid;
begin
  if not private.is_platform_admin() then raise exception 'Platform operator access required' using errcode='42501'; end if;
  select * into r from public.layout_revisions where id=revision_id for update;
  if not found or r.status not in ('ready_for_review','reviewed') or jsonb_array_length(r.validation_report->'errors')<>0 then
    raise exception 'Choose a validated local revision' using errcode='22023';
  end if;
  perform 1 from public.project_files where id=r.source_file_id and upload_status='ready' and archived_at is null for share;
  if not found then raise exception 'Source file unavailable' using errcode='22023'; end if;
  if request_key is null or payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>16000
    or (payload->>'format') is distinct from 'apexplot-alignment-v1'
    or (payload->>'source') is null or (payload->>'source') not in ('survey','georeferenced_cad','site_gps')
    or (payload->'independent_coordinates') is distinct from 'true'::jsonb
    or jsonb_typeof(payload->'source_note') is distinct from 'string'
    or char_length(trim(payload->>'source_note')) not between 10 and 2000
    or jsonb_typeof(payload->'phase_note') is distinct from 'string'
    or char_length(trim(payload->>'phase_note')) not between 10 and 2000
    or jsonb_typeof(payload->'accuracy_metres') is distinct from 'number'
    or not ((payload->>'accuracy_metres')::numeric>0 and (payload->>'accuracy_metres')::numeric<=1000)
    or jsonb_typeof(payload->'points') is distinct from 'array' then
    raise exception 'Invalid alignment evidence' using errcode='22023';
  end if;
  if jsonb_array_length(payload->'points')<>4 then raise exception 'Supply A/B/C and independent check D' using errcode='22023'; end if;
  for point in select value from jsonb_array_elements(payload->'points') loop
    ref:=point->'reference';
    if jsonb_typeof(point->'latitude') is distinct from 'number' or jsonb_typeof(point->'longitude') is distinct from 'number'
      or not ((point->>'latitude')::numeric between -75 and 75 and (point->>'longitude')::numeric between -179.9 and 179.9)
      or (ref->>'collection') is null or (ref->>'collection') not in ('plots','features')
      or jsonb_typeof(ref->'key') is distinct from 'string'
      or jsonb_typeof(ref->'vertex') is distinct from 'number' then
      raise exception 'Invalid corner reference or coordinate' using errcode='22023';
    end if;
    if (ref->>'vertex')::numeric<>trunc((ref->>'vertex')::numeric) or (ref->>'vertex')::numeric not between 0 and 999 then
      raise exception 'Invalid corner index' using errcode='22023'; end if;
    vertex:=(ref->>'vertex')::integer;
    select value into item from jsonb_array_elements(r.local_features->(ref->>'collection')) where value->>'key'=ref->>'key';
    if item is null or vertex>=jsonb_array_length(item->'ring')-1 then
      raise exception 'Corner is not part of this revision' using errcode='22023'; end if;
  end loop;
  select * into prior from public.layout_alignment_drafts where layout_revision_id=revision_id and layout_alignment_drafts.request_key=save_alignment_draft.request_key;
  if found then
    if prior.evidence<>payload then raise exception 'Request key already used for different evidence' using errcode='22023'; end if;
    return prior.id;
  end if;
  select * into latest from public.layout_alignment_drafts where layout_revision_id=revision_id order by version desc limit 1;
  if latest.id is distinct from expected_draft then raise exception 'Alignment changed; reload before saving' using errcode='40001'; end if;
  insert into public.layout_alignment_drafts(organisation_id,project_id,layout_revision_id,version,request_key,evidence,prepared_by)
    values(r.organisation_id,r.project_id,r.id,coalesce(latest.version,0)+1,request_key,payload,auth.uid()) returning id into result_id;
  insert into private.access_events(actor_id,organisation_id,action,target_id)
    values(auth.uid(),r.organisation_id,'layout_alignment_drafted',result_id);
  return result_id;
end;
$$;
revoke all on function public.save_alignment_draft(uuid,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.save_alignment_draft(uuid,jsonb,uuid,uuid) to authenticated;
commit;
