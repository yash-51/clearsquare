begin;

create table private.map_health_events (
  publication_id uuid not null references public.project_publications(id) on delete cascade,
  bucket timestamptz not null,
  observed_at timestamptz not null,
  stage text not null check (stage in ('session', 'credits', 'tiles')),
  outcome text not null check (outcome in ('ready', 'minute', 'daily', 'paused', 'provider', 'unavailable')),
  check (outcome <> 'ready' or stage = 'session'),
  primary key (publication_id, bucket, stage, outcome)
);
create index map_health_events_observed_idx on private.map_health_events (observed_at desc);
alter table private.map_health_events enable row level security;
revoke all on private.map_health_events from public, anon, authenticated, service_role;

create function public.record_map_health(public_key uuid, edition_id uuid, map_stage text, map_outcome text)
returns void language sql security definer set search_path = '' as $$
  insert into private.map_health_events (publication_id, bucket, observed_at, stage, outcome)
  select pub.id, date_trunc('minute', statement_timestamp()), statement_timestamp(), map_stage, map_outcome
  from public.projects p
  join public.project_publication_state s on s.project_id = p.id
  join public.project_publications pub on pub.id = s.publication_id
  where p.public_id = public_key and pub.id = edition_id and pub.snapshot->'placement' <> 'null'::jsonb
  on conflict do nothing;
$$;
revoke all on function public.record_map_health(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.record_map_health(uuid, uuid, text, text) to service_role;

create function public.map_health_report(include_details boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  return (
    with current_maps as (
      select p.id, p.name, o.name as workspace, pub.id as edition
      from public.projects p join public.organisations o on o.id = p.organisation_id
      join public.project_publication_state s on s.project_id = p.id
      join public.project_publications pub on pub.id = s.publication_id
      where pub.snapshot->'placement' <> 'null'::jsonb
    )
    select jsonb_build_object(
      'affected', (
        select count(distinct m.id) from current_maps m
        join private.map_health_events e on e.publication_id = m.edition
        where e.outcome <> 'ready' and e.observed_at >= now() - interval '1 hour'
      ),
      'projects', case when include_details then coalesce((
        select jsonb_agg(to_jsonb(health) order by health.last_issue desc nulls last, health.name, health.id)
        from (
          select m.id, m.name, m.workspace,
            max(e.observed_at) filter (where e.outcome = 'ready') as last_ready,
            max(e.observed_at) filter (where e.outcome <> 'ready') as last_issue,
            (array_agg(e.outcome order by e.observed_at desc) filter (where e.outcome <> 'ready'))[1] as last_reason
          from current_maps m
          left join private.map_health_events e on e.publication_id = m.edition
            and e.observed_at >= now() - interval '24 hours'
          group by m.id, m.name, m.workspace
        ) health
      ), '[]'::jsonb) else '[]'::jsonb end,
      'events', case when include_details then coalesce((
        select jsonb_agg(to_jsonb(event) order by event.observed_at desc)
        from (
          select p.id as project_id, p.name, e.observed_at, e.stage, e.outcome
          from private.map_health_events e
          join public.project_publications pub on pub.id = e.publication_id
          join public.projects p on p.id = pub.project_id
          where e.outcome <> 'ready' and e.observed_at >= now() - interval '24 hours'
          order by e.observed_at desc, e.publication_id, e.stage, e.outcome limit 60
        ) event
      ), '[]'::jsonb) else '[]'::jsonb end
    )
  );
end;
$$;
revoke all on function public.map_health_report(boolean) from public, anon, authenticated;
grant execute on function public.map_health_report(boolean) to authenticated;

commit;
