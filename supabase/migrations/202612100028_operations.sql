begin;

create table private.operations_events (
  publication_id uuid not null references public.project_publications(id) on delete cascade,
  bucket timestamptz not null,
  observed_at timestamptz not null,
  operation text not null check (operation in ('buyer_link', 'availability', 'enquiry_save')),
  outcome text not null check (outcome in ('ok', 'slow', 'unavailable', 'rate_limited')),
  response_ms integer check (response_ms between 0 and 180000),
  check (outcome <> 'rate_limited' or operation = 'enquiry_save'),
  check (outcome not in ('ok', 'slow') or operation <> 'enquiry_save'),
  primary key (publication_id, bucket, operation, outcome)
);
create index operations_events_observed_idx on private.operations_events (observed_at desc);
alter table private.operations_events enable row level security;
revoke all on private.operations_events from public, anon, authenticated, service_role;

create function public.record_operation(public_key uuid, edition_id uuid, operation_name text, operation_outcome text, elapsed_ms integer default null)
returns void language sql security definer set search_path = '' as $$
  insert into private.operations_events (publication_id, bucket, observed_at, operation, outcome, response_ms)
  select s.publication_id,
    date_bin(case when operation_outcome = 'ok' then interval '5 minutes' else interval '1 minute' end,
      statement_timestamp(), '2000-01-01 00:00:00+00'::timestamptz),
    statement_timestamp(), operation_name, operation_outcome, elapsed_ms
  from public.projects p join public.project_publication_state s on s.project_id = p.id
  where p.public_id = public_key and s.publication_id is not null
    and (s.publication_id = edition_id or (edition_id is null and operation_name = 'buyer_link' and operation_outcome = 'unavailable'))
  on conflict do nothing;
$$;
revoke all on function public.record_operation(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.record_operation(uuid, uuid, text, text, integer) to service_role;

create function public.operations_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;

  return (
    with operations as (
      select e.publication_id,
        max(e.observed_at) filter (where e.operation = 'buyer_link' and e.outcome in ('ok', 'slow')) as buyer_ok_at,
        max(e.observed_at) filter (where e.operation = 'buyer_link' and e.outcome = 'unavailable') as buyer_issue_at,
        max(e.observed_at) filter (where e.operation = 'availability' and e.outcome in ('ok', 'slow')) as availability_ok_at,
        max(e.observed_at) filter (where e.operation = 'availability' and e.outcome = 'unavailable') as availability_issue_at,
        max(e.observed_at) filter (where e.operation = 'enquiry_save' and e.outcome = 'unavailable') as enquiry_issue_at,
        count(*) filter (where e.operation = 'buyer_link' and e.outcome = 'slow') as buyer_slow_minutes,
        count(*) filter (where e.operation = 'availability' and e.outcome = 'unavailable'
          and e.observed_at >= now() - interval '15 minutes') as availability_failure_minutes,
        (array_agg(e.response_ms order by e.observed_at desc) filter (where e.operation = 'buyer_link'
          and e.outcome in ('ok', 'slow') and e.response_ms is not null))[1] as buyer_response_ms,
        (array_agg(e.response_ms order by e.observed_at desc) filter (where e.operation = 'availability'
          and e.outcome in ('ok', 'slow') and e.response_ms is not null))[1] as availability_response_ms
      from private.operations_events e
      where e.observed_at >= now() - interval '24 hours'
      group by e.publication_id
    ), leads as (
      select e.project_id, max(e.created_at) as last_saved_at,
        count(*) filter (where e.created_at >= now() - interval '24 hours') as saved_recently,
        count(*) filter (where n.status in ('queued', 'retry', 'sending')) as pending,
        min(n.created_at) filter (where n.status in ('queued', 'retry', 'sending')) as oldest_pending_at,
        count(*) filter (where n.status in ('queued', 'retry', 'sending') and n.created_at <= now() - interval '10 minutes') as delayed,
        count(*) filter (where n.status = 'needs_review') as needs_review,
        max(n.updated_at) filter (where n.status = 'accepted') as last_accepted_at
      from public.enquiries e
      left join public.enquiry_notifications n on n.enquiry_id = e.id
      where e.source = 'public_buyer'
      group by e.project_id
    )
    select jsonb_build_object(
      'checked_at', now(),
      'projects', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'workspace', o.name, 'public_id', p.public_id,
          'published', s.publication_id is not null,
          'buyer_ok_at', h.buyer_ok_at, 'buyer_issue_at', h.buyer_issue_at,
          'availability_ok_at', h.availability_ok_at, 'availability_issue_at', h.availability_issue_at,
          'enquiry_issue_at', h.enquiry_issue_at,
          'buyer_slow_minutes', coalesce(h.buyer_slow_minutes, 0),
          'availability_failure_minutes', coalesce(h.availability_failure_minutes, 0),
          'buyer_response_ms', h.buyer_response_ms, 'availability_response_ms', h.availability_response_ms,
          'last_saved_at', l.last_saved_at, 'saved_recently', coalesce(l.saved_recently, 0),
          'has_notification_recipient', coalesce(es.notification_email, '') <> '',
          'pending', coalesce(l.pending, 0), 'delayed', coalesce(l.delayed, 0),
          'needs_review', coalesce(l.needs_review, 0),
          'oldest_pending_at', l.oldest_pending_at, 'last_accepted_at', l.last_accepted_at
        ) order by p.name, p.id)
        from public.projects p join public.organisations o on o.id = p.organisation_id
        left join public.project_publication_state s on s.project_id = p.id
        left join public.project_enquiry_settings es on es.project_id = p.id
        left join operations h on h.publication_id = s.publication_id
        left join leads l on l.project_id = p.id
      ), '[]'::jsonb),
      'issues', coalesce((
        select jsonb_agg(to_jsonb(issue) order by issue.observed_at desc)
        from (
          select p.id as project_id, p.name, e.operation, e.outcome, e.observed_at, e.response_ms
          from private.operations_events e
          join public.project_publications pub on pub.id = e.publication_id
          join public.projects p on p.id = pub.project_id
          where e.outcome <> 'ok' and e.observed_at >= now() - interval '24 hours'
          order by e.observed_at desc, e.publication_id, e.operation, e.outcome limit 60
        ) issue
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.operations_report() from public, anon, authenticated;
grant execute on function public.operations_report() to authenticated;

commit;
