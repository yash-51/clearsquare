begin;

create table private.supabase_transfer_snapshot (
  singleton boolean primary key default true check (singleton),
  period_start date not null,
  period_end date not null check (period_end >= period_start and period_end <= period_start + 62),
  uncached_mb numeric(12,2) not null check (uncached_mb >= 0),
  cached_mb numeric(12,2) not null check (cached_mb >= 0),
  recorded_at timestamptz not null default now()
);
alter table private.supabase_transfer_snapshot enable row level security;
revoke all on private.supabase_transfer_snapshot from public, anon, authenticated, service_role;

create function public.save_supabase_transfer_snapshot(start_date date, end_date date, uncached numeric, cached numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  if start_date > current_date or end_date < start_date or end_date > start_date + 62
    or uncached not between 0 and 9999999999.99 or cached not between 0 and 9999999999.99
  then
    raise exception 'Invalid transfer snapshot' using errcode = '22023';
  end if;
  insert into private.supabase_transfer_snapshot (period_start, period_end, uncached_mb, cached_mb)
  values (start_date, end_date, uncached, cached)
  on conflict (singleton) do update set
    period_start = excluded.period_start, period_end = excluded.period_end, uncached_mb = excluded.uncached_mb,
    cached_mb = excluded.cached_mb, recorded_at = excluded.recorded_at;
end;
$$;
revoke all on function public.save_supabase_transfer_snapshot(date, date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.save_supabase_transfer_snapshot(date, date, numeric, numeric) to authenticated;

create function public.infrastructure_health() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'storage_bytes', (
      select coalesce(sum(case when (metadata->>'size') ~ '^[0-9]{1,15}$' then (metadata->>'size')::bigint end), 0)
      from storage.objects where bucket_id = 'project-files'
    ),
    'transfer', (select (to_jsonb(s) - 'singleton') || jsonb_build_object(
      'current_period', current_date between s.period_start and s.period_end
    ) from private.supabase_transfer_snapshot s)
  );
end;
$$;
revoke all on function public.infrastructure_health() from public, anon, authenticated;
grant execute on function public.infrastructure_health() to authenticated;

commit;
