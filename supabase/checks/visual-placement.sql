-- Hosted development check: all synthetic placement/audit rows roll back.
begin;
do $$
begin
  if not (select relrowsecurity from pg_class where oid='public.layout_alignment_drafts'::regclass) then raise exception 'RLS missing'; end if;
  if has_table_privilege('authenticated','public.layout_alignment_drafts','INSERT,UPDATE,DELETE') then raise exception 'Direct writes granted'; end if;
  if has_function_privilege('anon','public.save_visual_placement(uuid,jsonb,uuid,uuid)','EXECUTE') then raise exception 'Anonymous execute granted'; end if;
  perform set_config('request.jwt.claim.sub',(select user_id::text from public.platform_admins order by created_at limit 1),true);
end; $$;
set local role authenticated;
do $$
declare r public.layout_revisions; payload jsonb; first_id uuid; prior_id uuid; key uuid:=gen_random_uuid(); original_count integer; original_status text;
begin
  select * into strict r from public.layout_revisions where status in ('ready_for_review','reviewed') and jsonb_array_length(validation_report->'errors')=0 order by created_at desc limit 1;
  select count(*) into original_count from public.layout_alignment_drafts where layout_revision_id=r.id;
  original_status:=r.alignment_status;
  select id into prior_id from public.layout_alignment_drafts where layout_revision_id=r.id order by version desc limit 1;
  payload:='{"format":"apexplot-visual-placement-v1","source":"operator_visual","approximate":true,"confirmed":true,"phase_note":"SYNTHETIC placement test only; rolled back","transform":{"longitude":74,"latitude":18,"rotation":45,"span_metres":200}}'::jsonb;
  first_id:=public.save_visual_placement(r.id,payload,key,prior_id);
  if public.save_visual_placement(r.id,payload,key,null)<>first_id then raise exception 'Retry not idempotent'; end if;
  if (select evidence from public.layout_alignment_drafts where id=first_id)<>payload then raise exception 'Readback mismatch'; end if;
  if (select count(*) from public.layout_alignment_drafts where layout_revision_id=r.id)<>original_count+1 then raise exception 'Unexpected row count'; end if;
  begin
    perform public.save_visual_placement(r.id,payload,gen_random_uuid(),prior_id);
    raise exception 'Stale save accepted';
  exception when serialization_failure then null; end;
  begin
    perform public.save_visual_placement(r.id,jsonb_set(payload,'{approximate}','false'),gen_random_uuid(),first_id);
    raise exception 'Verified claim accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_visual_placement(r.id,jsonb_set(payload,'{transform,span_metres}','9999'),gen_random_uuid(),first_id);
    raise exception 'Oversized transform accepted';
  exception when invalid_parameter_value then null; end;
  if (select alignment_status from public.layout_revisions where id=r.id) is distinct from original_status then raise exception 'Approval changed'; end if;
  perform set_config('request.jwt.claim.sub','',true);
  if exists(select 1 from public.layout_alignment_drafts) then raise exception 'Unassigned identity read evidence'; end if;
  begin
    perform public.save_visual_placement(r.id,payload,gen_random_uuid(),first_id);
    raise exception 'Missing admin accepted';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
select '12 visual placement checks passed; synthetic rows rolled back' as result;
