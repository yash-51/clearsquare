-- Development-only, synthetic evidence. Every row and audit event rolls back.
begin;
do $$
begin
  if not (select relrowsecurity from pg_class where oid='public.layout_alignment_drafts'::regclass) then raise exception 'RLS is not enabled'; end if;
  if has_table_privilege('authenticated','public.layout_alignment_drafts','INSERT,UPDATE,DELETE') then raise exception 'Unexpected mutation grant'; end if;
  if has_function_privilege('anon','public.save_alignment_draft(uuid,jsonb,uuid,uuid)','EXECUTE') then raise exception 'Unexpected anonymous RPC grant'; end if;
  perform set_config('request.jwt.claim.sub',(select user_id::text from public.platform_admins order by created_at limit 1),true);
end; $$;
set local role authenticated;
do $$
declare r public.layout_revisions; shape jsonb; payload jsonb; first_id uuid; same_id uuid; key uuid:=gen_random_uuid(); original_count integer;
begin
  select * into strict r from public.layout_revisions where status in ('ready_for_review','reviewed') and jsonb_array_length(validation_report->'errors')=0 order by created_at desc limit 1;
  shape:=r.local_features->'plots'->0;
  select count(*) into original_count from public.layout_alignment_drafts where layout_revision_id=r.id;
  payload:=jsonb_build_object('format','apexplot-alignment-v1','source','survey','source_note','SYNTHETIC verification only; rolled back',
    'phase_note','SYNTHETIC phase description; not actual site evidence','accuracy_metres',1,'independent_coordinates',true,
    'points',(select jsonb_agg(jsonb_build_object('reference',jsonb_build_object('collection','plots','key',shape->>'key','vertex',i),
      'latitude',18+i*0.0001,'longitude',74+i*0.0001) order by i) from generate_series(0,3) i));
  first_id:=public.save_alignment_draft(r.id,payload,key,(select id from public.layout_alignment_drafts where layout_revision_id=r.id order by version desc limit 1));
  same_id:=public.save_alignment_draft(r.id,payload,key,null);
  if first_id<>same_id or (select count(*) from public.layout_alignment_drafts where layout_revision_id=r.id)<>original_count+1 then raise exception 'Retry was not idempotent'; end if;
  begin
    perform public.save_alignment_draft(r.id,payload,gen_random_uuid(),null);
    raise exception 'Stale save was accepted';
  exception when serialization_failure then null; end;
  if (select alignment_status from public.layout_revisions where id=r.id)<>'pending' then raise exception 'Draft changed approval'; end if;
  begin
    update public.layout_alignment_drafts set version=42 where id=first_id;
    raise exception 'Direct mutation succeeded';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub','',true);
  if exists(select 1 from public.layout_alignment_drafts) then raise exception 'Unassigned identity read private evidence'; end if;
  begin
    perform public.save_alignment_draft(r.id,payload,gen_random_uuid(),first_id);
    raise exception 'Missing admin identity was accepted';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
select '9 alignment evidence checks passed; all synthetic rows rolled back' as result;
