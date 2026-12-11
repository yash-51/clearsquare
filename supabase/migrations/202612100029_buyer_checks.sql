begin;

create table private.buyer_checks (
  publication_id uuid primary key references public.project_publications(id) on delete cascade,
  checked_at timestamptz not null,
  link_result text not null check (link_result in ('ok', 'protected', 'missing', 'unexpected', 'unavailable')),
  inventory_result text not null check (inventory_result in ('ok', 'protected', 'missing', 'unexpected', 'unavailable', 'skipped')),
  inventory_checked_at timestamptz,
  link_streak integer not null check (link_streak >= 0),
  inventory_streak integer not null check (inventory_streak >= 0),
  link_ms integer not null check (link_ms between 0 and 30000),
  inventory_ms integer check (inventory_ms between 0 and 30000)
);
alter table private.buyer_checks enable row level security;
revoke all on private.buyer_checks from public, anon, authenticated, service_role;

create function public.due_buyer_checks() returns table (public_id uuid, edition_id uuid)
language sql stable security definer set search_path = '' as $$
  select p.public_id, s.publication_id
  from public.projects p join public.project_publication_state s on s.project_id = p.id
  left join private.buyer_checks c on c.publication_id = s.publication_id
  where s.publication_id is not null and (c.checked_at is null or c.checked_at <= now() - interval '4 minutes 30 seconds')
  order by c.checked_at asc nulls first, p.id limit 12;
$$;
revoke all on function public.due_buyer_checks() from public, anon, authenticated;
grant execute on function public.due_buyer_checks() to service_role;

create function public.store_buyer_check(public_key uuid, edition_id uuid, started_at timestamptz, link_status text,
  inventory_status text, link_elapsed integer, inventory_elapsed integer)
returns void language sql security definer set search_path = '' as $$
  insert into private.buyer_checks as c (publication_id, checked_at, link_result, inventory_result,
    inventory_checked_at, link_streak, inventory_streak, link_ms, inventory_ms)
  select s.publication_id, started_at, link_status, inventory_status,
    case when inventory_status <> 'skipped' then started_at end,
    (link_status <> 'ok')::integer, (inventory_status not in ('ok', 'skipped'))::integer, link_elapsed, inventory_elapsed
  from public.projects p join public.project_publication_state s on s.project_id = p.id
  where p.public_id = public_key and s.publication_id = edition_id
  on conflict (publication_id) do update set
    checked_at = excluded.checked_at,
    link_result = excluded.link_result,
    inventory_result = case when excluded.inventory_result = 'skipped' then c.inventory_result else excluded.inventory_result end,
    inventory_checked_at = coalesce(excluded.inventory_checked_at, c.inventory_checked_at),
    link_streak = case
      when excluded.link_result = 'ok' then 0
      when excluded.checked_at > c.checked_at + interval '30 minutes' then 1
      else c.link_streak + 1 end,
    inventory_streak = case
      when excluded.inventory_result = 'ok' then 0
      when excluded.inventory_result = 'skipped' then c.inventory_streak
      when c.inventory_checked_at < excluded.checked_at - interval '30 minutes' then 1
      else c.inventory_streak + 1 end,
    link_ms = excluded.link_ms,
    inventory_ms = coalesce(excluded.inventory_ms, c.inventory_ms)
  where excluded.checked_at >= c.checked_at + interval '30 seconds';
$$;
revoke all on function public.store_buyer_check(uuid, uuid, timestamptz, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.store_buyer_check(uuid, uuid, timestamptz, text, text, integer, integer) to service_role;

create function public.buyer_checks_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_object_agg(s.project_id::text, to_jsonb(c) - 'publication_id')
    from public.project_publication_state s join private.buyer_checks c on c.publication_id = s.publication_id
  ), '{}'::jsonb);
end;
$$;
revoke all on function public.buyer_checks_report() from public, anon, authenticated;
grant execute on function public.buyer_checks_report() to authenticated;

create function public.prune_health_events() returns void
language sql security definer set search_path = '' as $$
  delete from private.operations_events where observed_at < now() - interval '7 days';
  delete from private.map_health_events where observed_at < now() - interval '7 days';
$$;
revoke all on function public.prune_health_events() from public, anon, authenticated;
grant execute on function public.prune_health_events() to service_role;

commit;
