begin;
-- One consistent, minimal snapshot. No map sessions, tiles, content or actor details.
create function public.viewer_inventory_snapshot(target_project uuid,target_revision uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r public.layout_revisions; visible_prices boolean;
begin
  select * into r from public.layout_revisions where id=target_revision and project_id=target_project;
  if auth.uid() is null or r.id is null or not private.can_access_organisation(r.organisation_id)
    or not (r.status='reviewed' or (r.status='ready_for_review' and private.can_manage_organisation(r.organisation_id))) then
    raise exception 'Preview access denied' using errcode='42501'; end if;
  select show_prices into visible_prices from public.projects where id=target_project;
  return jsonb_build_object('checked_at',statement_timestamp(),'plots',coalesce((
    select jsonb_agg(jsonb_build_object('id',g.plot_id,'status',coalesce(i.status,'unknown'),
      'inventory_updated_at',i.updated_at,'price_updated_at',case when visible_prices then p.updated_at end,
      'price',case when visible_prices and p.amount_paise is not null then jsonb_build_object('amount_paise',p.amount_paise,'basis',p.basis) end) order by g.plot_id)
    from public.plot_geometries g
    left join public.plot_inventory i on i.plot_id=g.plot_id
    left join public.plot_prices p on p.plot_id=g.plot_id
    where g.layout_revision_id=r.id
  ),'[]'::jsonb));
end;
$$;
revoke all on function public.viewer_inventory_snapshot(uuid,uuid) from public,anon,authenticated;
grant execute on function public.viewer_inventory_snapshot(uuid,uuid) to authenticated;
commit;
