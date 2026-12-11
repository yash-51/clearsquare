begin;
-- One transaction, retaining every per-plot permission, version and audit check.
create function public.save_plot_availability_batch(target_project uuid, changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org uuid; item jsonb; plot_project uuid; saved jsonb; result jsonb := '[]'::jsonb; count_rows integer;
begin
  select organisation_id into org from public.projects where id=target_project;
  if auth.uid() is null or org is null or not private.can_access_organisation(org) then
    raise exception 'Project access denied' using errcode='42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' then
    raise exception 'Invalid availability batch' using errcode='22023';
  end if;
  count_rows := jsonb_array_length(changes);
  if count_rows<1 or count_rows>500 or count_rows<>(select count(distinct (x->>'plot_id')::uuid) from jsonb_array_elements(changes) x) then
    raise exception 'Provide 1 to 500 unique plots' using errcode='22023';
  end if;
  -- Consistent identity lock ordering avoids deadlocks between overlapping batches.
  for item in select x from jsonb_array_elements(changes) x order by (x->>'plot_id')::uuid loop
    select project_id into plot_project from public.plots where id=(item->>'plot_id')::uuid for update;
    if not found or plot_project<>target_project then
      raise exception 'Plot is outside this project' using errcode='42501';
    end if;
    saved := public.save_plot_availability(
      (item->>'plot_id')::uuid, item->>'status', (item->>'version')::integer, (item->>'request_key')::uuid
    );
    result := result || jsonb_build_array(saved);
  end loop;
  return result;
end;
$$;
revoke all on function public.save_plot_availability_batch(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_plot_availability_batch(uuid,jsonb) to authenticated;
commit;
