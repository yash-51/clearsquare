begin;

create function public.project_buyer_analytics(target_project uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  cutoff timestamptz := now() - interval '30 days';
begin
  if not exists (
    select 1 from public.projects p
    where p.id = target_project and private.can_manage_organisation(p.organisation_id)
  ) then
    raise exception 'Project analytics access required' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'visits', count(*),
      'opened_plot', count(*) filter (where opened_plot),
      'opened_enquiry', count(*) filter (where opened_enquiry),
      'saved_enquiry', count(*) filter (where saved_enquiry),
      'total_enquiries', (
        select count(*) from public.enquiries e
        where e.project_id = target_project and e.source = 'public_buyer' and e.created_at >= cutoff
      )
    )
    from private.buyer_analytics_visits v
    where v.project_id = target_project and v.started_at >= cutoff
  );
end;
$$;

revoke all on function public.project_buyer_analytics(uuid) from public, anon, authenticated;
grant execute on function public.project_buyer_analytics(uuid) to authenticated;

commit;
