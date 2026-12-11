begin;
-- Approximate transforms share the append-only revision history, but cannot claim
-- independent control coordinates or alter approved/source geometry.
create function public.save_visual_placement(revision_id uuid,payload jsonb,request_key uuid,expected_draft uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare r public.layout_revisions; prior public.layout_alignment_drafts; latest public.layout_alignment_drafts;
  t jsonb; field text; result_id uuid;
begin
  if not private.is_platform_admin() then raise exception 'Platform operator access required' using errcode='42501'; end if;
  select * into r from public.layout_revisions where id=revision_id for update;
  if not found or r.status not in ('ready_for_review','reviewed') or jsonb_array_length(r.validation_report->'errors')<>0 then
    raise exception 'Choose a validated local revision' using errcode='22023'; end if;
  perform 1 from public.project_files where id=r.source_file_id and upload_status='ready' and archived_at is null for share;
  if not found then raise exception 'Source file unavailable' using errcode='22023'; end if;
  if request_key is null or payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>16000
    or (payload->>'format') is distinct from 'apexplot-visual-placement-v1'
    or (payload->>'source') is distinct from 'operator_visual'
    or (payload->'approximate') is distinct from 'true'::jsonb
    or (payload->'confirmed') is distinct from 'true'::jsonb
    or jsonb_typeof(payload->'phase_note') is distinct from 'string'
    or char_length(trim(payload->>'phase_note')) not between 10 and 2000
    or jsonb_typeof(payload->'transform') is distinct from 'object'
    or payload - array['format','source','approximate','confirmed','phase_note','transform'] <> '{}'::jsonb then
    raise exception 'Invalid approximate placement evidence' using errcode='22023'; end if;
  t := payload->'transform';
  foreach field in array array['latitude','longitude','rotation','span_metres'] loop
    if jsonb_typeof(t->field) is distinct from 'number' then
      raise exception 'Invalid placement transform' using errcode='22023'; end if;
  end loop;
  if t - array['latitude','longitude','rotation','span_metres'] <> '{}'::jsonb
    or not ((t->>'latitude')::numeric between -75 and 75)
    or not ((t->>'longitude')::numeric between -179.9 and 179.9)
    or not ((t->>'rotation')::numeric between -180 and 180)
    or not ((t->>'span_metres')::numeric between 10 and 2000) then
    raise exception 'Placement transform is outside supported bounds' using errcode='22023'; end if;
  select * into prior from public.layout_alignment_drafts where layout_revision_id=revision_id and layout_alignment_drafts.request_key=save_visual_placement.request_key;
  if found then
    if prior.evidence<>payload then raise exception 'Request key already used for different evidence' using errcode='22023'; end if;
    return prior.id;
  end if;
  select * into latest from public.layout_alignment_drafts where layout_revision_id=revision_id order by version desc limit 1;
  if latest.id is distinct from expected_draft then raise exception 'Alignment changed; reload before saving' using errcode='40001'; end if;
  insert into public.layout_alignment_drafts(organisation_id,project_id,layout_revision_id,version,request_key,evidence,prepared_by)
    values(r.organisation_id,r.project_id,r.id,coalesce(latest.version,0)+1,request_key,payload,auth.uid()) returning id into result_id;
  insert into private.access_events(actor_id,organisation_id,action,target_id)
    values(auth.uid(),r.organisation_id,'layout_visual_placement_drafted',result_id);
  return result_id;
end;
$$;
revoke all on function public.save_visual_placement(uuid,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.save_visual_placement(uuid,jsonb,uuid,uuid) to authenticated;
commit;
