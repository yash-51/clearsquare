-- Hosted development verification. All inventory and audit changes roll back.
begin;
do $$
declare admin_id uuid; target uuid; start_version integer; request_id uuid:=gen_random_uuid(); result jsonb; before_events integer;
begin
  select user_id into strict admin_id from public.platform_admins limit 1;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  select p.id into strict target from public.plots p join public.plot_geometries g on g.plot_id=p.id
    join public.layout_revisions r on r.id=g.layout_revision_id
    where p.retired_at is null and r.status in ('ready_for_review','reviewed') limit 1;
  select coalesce((select version from public.plot_inventory where plot_id=target),0) into start_version;
  select count(*) into before_events from public.inventory_events where plot_id=target;
  result:=public.save_plot_availability(target,'available',start_version,request_id);
  if result->>'status'<>'available' or (result->>'version')::integer<>start_version+1 then raise exception 'Save/readback failed'; end if;
  result:=public.save_plot_availability(target,'available',start_version,request_id);
  if (select count(*) from public.inventory_events where plot_id=target)<>before_events+1 then raise exception 'Retry duplicated audit'; end if;
  begin
    perform public.save_plot_availability(target,'sold',start_version,gen_random_uuid());
    raise exception 'Stale write accepted';
  exception when serialization_failure then null; end;
  if (select status from public.plot_inventory where plot_id=target)<>'available' then raise exception 'Stale write overwrote status'; end if;
  if has_table_privilege('authenticated','public.plot_inventory','INSERT,UPDATE,DELETE') or
    has_table_privilege('authenticated','public.inventory_events','INSERT,UPDATE,DELETE') then raise exception 'Direct mutation privilege exposed'; end if;
  if has_function_privilege('anon','public.save_plot_availability(uuid,text,integer,uuid)','EXECUTE') then raise exception 'Anonymous save exposed'; end if;
end;
$$;
select 'Save/readback, retry, audit, stale-write rejection and privileges passed. All test changes rolled back.' as result;
rollback;
