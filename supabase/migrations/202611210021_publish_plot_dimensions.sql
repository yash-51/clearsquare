begin;

create function public.publish_plot_dimensions(
  target_project uuid, expected_version integer, request_id uuid
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  project_org uuid;
  state public.project_publication_state;
  edition public.project_publications;
  prior public.project_publications;
  request jsonb := jsonb_build_object('kind','plot_dimensions','version',expected_version);
  snapshot jsonb;
  saved uuid;
begin
  select p.organisation_id into project_org from public.projects p
    where p.id=target_project and auth.uid() is not null
      and private.can_manage_organisation(p.organisation_id) for update;
  if not found then raise exception 'Project manager access required' using errcode='42501'; end if;
  if request_id is null then raise exception 'Missing publication request' using errcode='22023'; end if;

  select * into state from public.project_publication_state s where s.project_id=target_project for update;
  select * into prior from public.project_publications b
    where b.created_by=auth.uid() and b.request_key=request_id;
  if found then
    if prior.project_id<>target_project or prior.snapshot->'_request' is distinct from request then
      raise exception 'Request already used' using errcode='22023';
    end if;
    if state.publication_id is distinct from prior.id then
      raise exception 'Publication changed. Reload.' using errcode='40001';
    end if;
    return prior.id;
  end if;
  if expected_version is distinct from state.version or state.publication_id is null then
    raise exception 'Publication changed. Reload.' using errcode='40001';
  end if;

  select * into strict edition from public.project_publications b
    where b.project_id=target_project and b.id=state.publication_id;
  -- Inherit the approved edition and let the insert trigger copy current dimensions.
  -- Remove older values first, including any that were cleared in the editor.
  snapshot := jsonb_set(edition.snapshot, '{data,plots}', (
    select jsonb_agg(plot.value - 'sourceDimensions' order by plot.ordinality)
    from jsonb_array_elements(edition.snapshot#>'{data,plots}') with ordinality as plot(value,ordinality)
  ), false) || jsonb_build_object('_request',request);
  insert into public.project_publications(organisation_id,project_id,revision_id,created_by,request_key,snapshot)
    values(project_org,target_project,edition.revision_id,auth.uid(),request_id,snapshot) returning id into saved;
  update public.project_publication_state set publication_id=saved,version=version+1,updated_at=clock_timestamp()
    where project_id=target_project;
  insert into private.access_events(actor_id,organisation_id,action,target_id)
    values(auth.uid(),project_org,'plot_dimensions_published',saved);
  return saved;
end;
$$;

revoke all on function public.publish_plot_dimensions(uuid,integer,uuid) from public,anon,authenticated;
grant execute on function public.publish_plot_dimensions(uuid,integer,uuid) to authenticated;

commit;
