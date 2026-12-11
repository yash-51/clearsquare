begin;

alter table private.buyer_analytics_visits
  add column opened_whatsapp boolean not null default false;

create or replace function public.record_buyer_analytics(
  public_key uuid, edition_id uuid, visit_key uuid, step text, saved_reference uuid default null
) returns void
language plpgsql security definer set search_path='' as $$
declare
  target_project uuid;
begin
  if visit_key is null or step is null or step not in
    ('map_viewed', 'plot_opened', 'enquiry_opened', 'enquiry_saved', 'whatsapp_opened') then
    raise exception 'Invalid buyer analytics event' using errcode='22023';
  end if;

  select p.id into target_project
  from public.projects p
  join public.project_publication_state s on s.project_id = p.id
  where p.public_id = public_key and s.publication_id = edition_id;
  if target_project is null then
    raise exception 'Buyer page unavailable' using errcode='42501';
  end if;

  if step = 'enquiry_saved' and not exists (
    select 1 from public.enquiries e
    where e.id = saved_reference and e.project_id = target_project
      and e.publication_id = edition_id and e.source = 'public_buyer'
      and e.created_at >= now() - interval '1 day'
  ) then
    raise exception 'Confirmed enquiry required' using errcode='42501';
  end if;

  if not exists (
    select 1 from private.buyer_analytics_visits
    where project_id = target_project and visit_id = visit_key
  ) then
    -- Serialize admissions for this project without sharing business-write locks.
    perform pg_advisory_xact_lock(hashtextextended('buyer-analytics:' || target_project::text, 0));
    delete from private.buyer_analytics_visits
      where project_id = target_project and started_at < now() - interval '30 days';
    if (select count(*) from private.buyer_analytics_visits
        where project_id = target_project and started_at >= now() - interval '1 day') >= 5000
      and not exists (select 1 from private.buyer_analytics_visits
        where project_id = target_project and visit_id = visit_key) then
      raise exception 'Buyer analytics capacity reached' using errcode='54000';
    end if;
  end if;

  insert into private.buyer_analytics_visits
    (project_id, visit_id, opened_plot, opened_enquiry, saved_enquiry, opened_whatsapp)
  values (target_project, visit_key, step = 'plot_opened',
    step in ('enquiry_opened', 'enquiry_saved'), step = 'enquiry_saved', step = 'whatsapp_opened')
  on conflict (project_id, visit_id) do update set
    opened_plot = buyer_analytics_visits.opened_plot or excluded.opened_plot,
    opened_enquiry = buyer_analytics_visits.opened_enquiry or excluded.opened_enquiry,
    saved_enquiry = buyer_analytics_visits.saved_enquiry or excluded.saved_enquiry,
    opened_whatsapp = buyer_analytics_visits.opened_whatsapp or excluded.opened_whatsapp;
end;
$$;

create or replace function public.product_analytics() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  cutoff timestamptz := now() - interval '30 days';
begin
  if not private.is_platform_admin() then
    raise exception 'Platform operator access required' using errcode='42501';
  end if;

  return jsonb_build_object(
    'buyer', (
      select jsonb_build_object(
        'visits', count(*),
        'opened_plot', count(*) filter (where opened_plot),
        'opened_enquiry', count(*) filter (where opened_enquiry),
        'opened_whatsapp', count(*) filter (where opened_whatsapp),
        'saved_enquiry', count(*) filter (where saved_enquiry),
        'total_enquiries', (
          select count(*) from public.enquiries
          where source = 'public_buyer' and created_at >= cutoff
        )
      )
      from private.buyer_analytics_visits where started_at >= cutoff
    ),
    'workspace', (
      select jsonb_build_object(
        'projects', count(*),
        'prepared_layout', count(*) filter (where exists (
          select 1 from public.layout_revisions r
          where r.project_id = p.id and r.status in ('ready_for_review', 'reviewed')
        )),
        'published', count(*) filter (where exists (
          select 1 from public.project_publications pub where pub.project_id = p.id
        )),
        'availability_changes', (
          select count(*) from public.inventory_events where created_at >= cutoff
        ),
        'followed_up', (
          select count(distinct event.enquiry_id)
          from public.enquiry_events event join public.enquiries e on e.id = event.enquiry_id
          where e.source = 'public_buyer' and event.after_status <> 'new'
            and event.created_at >= cutoff
        )
      )
      from public.projects p where p.created_at >= cutoff
    )
  );
end;
$$;

create or replace function public.project_buyer_analytics(target_project uuid) returns jsonb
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
      'opened_whatsapp', count(*) filter (where opened_whatsapp),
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

commit;
