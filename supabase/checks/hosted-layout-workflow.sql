-- Hosted development only. Requires one operator-created revision. Uses synthetic geometry; rolls everything back.
begin;
do $$
declare seed public.layout_revisions; payload jsonb; changed jsonb; first uuid; second uuid; request uuid:=gen_random_uuid(); before_id uuid; after_id uuid; state text; alignment text; denied boolean;
begin
  select * into seed from public.layout_revisions order by created_at limit 1;
  if not found then raise exception 'Import an initial operator revision before running this check'; end if;
  payload:='{"format":"apexplot-layout-v1","coordinates":"local","unit":"metres","y_axis":"up","title":"Synthetic workflow fixture","notes":"Test-only geometry, rolled back.","features":[],"plots":[{"key":"workflow-check-only","label":"Test 1","kind":"plot","source_area":900,"area_unit":"sq_ft","aliases":[],"note":"Test only","ring":[[0,0],[1,0],[1,1],[0,1],[0,0]]}]}';
  perform set_config('request.jwt.claim.sub',seed.prepared_by::text,true);
  set local role authenticated;
  first:=public.import_layout(seed.project_id,seed.source_file_id,payload,request);
  if public.import_layout(seed.project_id,seed.source_file_id,payload,request)<>first then raise exception 'Retry was not idempotent'; end if;
  select plot_id into before_id from public.plot_geometries where layout_revision_id=first;
  changed:=jsonb_set(payload,'{plots,0,label}','"Renamed test"');
  second:=public.import_layout(seed.project_id,seed.source_file_id,changed,gen_random_uuid());
  select plot_id into after_id from public.plot_geometries where layout_revision_id=second;
  if before_id<>after_id then raise exception 'Plot identity changed across revisions'; end if;
  if (select label from public.plot_geometries where layout_revision_id=first)<>'Test 1' then raise exception 'Historical schedule changed'; end if;
  perform public.review_layout(second,true,'Synthetic workflow check only; rolled back.');
  select status,alignment_status into state,alignment from public.layout_revisions where id=second;
  if state<>'reviewed' then raise exception 'Plan review not stored'; end if;
  if alignment<>'pending' then raise exception 'Plan review incorrectly verified geographic alignment'; end if;
  denied:=false;
  begin perform public.review_layout(second,false,'Attempt rewrite');exception when invalid_parameter_value then denied:=true;end;
  if not denied then raise exception 'Historical review could be rewritten'; end if;
end;
$$;
rollback;
select '6 hosted revision workflow checks passed; synthetic revisions rolled back' as result;
