begin;

-- Store edge assignments in the imported revision JSON and copy only the public
-- measurement fields into new buyer editions.
create function private.snapshot_plot_edge_measurements() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.snapshot := jsonb_set(new.snapshot, '{data,plots}', (
    select coalesce(jsonb_agg(
      case when jsonb_typeof(source.item->'edge_measurements') = 'array'
        and source.item->'ring' = plot.value->'ring'
      then (plot.value - 'edgeMeasurements')
        || jsonb_build_object('edgeMeasurements', source.item->'edge_measurements')
      else plot.value - 'edgeMeasurements' end
      order by plot.ordinality), '[]'::jsonb)
    from jsonb_array_elements(new.snapshot#>'{data,plots}') with ordinality as plot(value, ordinality)
    left join public.plots p on p.project_id = new.project_id and p.id = (plot.value->>'id')::uuid
    left join public.layout_revisions r on r.id = new.revision_id and r.project_id = new.project_id
    left join lateral (
      select item from jsonb_array_elements(r.local_features->'plots') as source_plot(item)
      where item->>'key' = p.external_key limit 1
    ) source on true
  ), false);
  return new;
end;
$$;

revoke all on function private.snapshot_plot_edge_measurements() from public, anon, authenticated;
create trigger snapshot_plot_edge_measurements before insert on public.project_publications
  for each row execute function private.snapshot_plot_edge_measurements();

commit;
