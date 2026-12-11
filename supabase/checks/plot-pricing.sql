-- Hosted development verification: all prices, batches and audit entries roll back.
begin;
do $$
declare admin_id uuid; target uuid; project uuid; start_version integer; key uuid:=gen_random_uuid(); payload jsonb; before_events integer;
begin
  select user_id into strict admin_id from public.platform_admins limit 1;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  select p.id,p.project_id into strict target,project from public.plots p join public.plot_geometries g on g.plot_id=p.id
    join public.layout_revisions r on r.id=g.layout_revision_id
    where p.retired_at is null and r.status in ('ready_for_review','reviewed') limit 1;
  select coalesce((select version from public.plot_prices where plot_id=target),0) into start_version;
  select count(*) into before_events from public.price_events where plot_id=target;
  payload:=jsonb_build_array(jsonb_build_object('plot_id',target,'amount_paise',123456,'basis','sq_ft','version',start_version));
  perform public.save_plot_prices(project,payload,key);
  if (select amount_paise from public.plot_prices where plot_id=target)<>123456 then raise exception 'Readback failed'; end if;
  perform public.save_plot_prices(project,payload,key);
  if (select count(*) from public.price_events where plot_id=target)<>before_events+1 then raise exception 'Duplicate audit'; end if;
  begin
    perform public.save_plot_prices(project,payload,gen_random_uuid());
    raise exception 'Stale price accepted';
  exception when serialization_failure then null; end;
  if has_table_privilege('authenticated','public.plot_prices','INSERT,UPDATE,DELETE') or
     has_table_privilege('authenticated','public.price_events','INSERT,UPDATE,DELETE') or
     has_function_privilege('anon','public.save_plot_prices(uuid,jsonb,uuid)','EXECUTE') then raise exception 'Unexpected write access'; end if;
end;
$$;
select 'Pricing save/readback, retry, history, stale-write and privilege checks passed. Test changes rolled back.' as result;
rollback;
