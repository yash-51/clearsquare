begin;

-- Release the app's numeric minute_limit parser before applying this migration to a live database.
-- Eight map opens at roughly 50 tiles each, with headroom for attribution and interaction.
alter table private.map_preview_budget
  add column minute_limit integer not null default 700 check (minute_limit > 0),
  drop constraint map_preview_budget_minute_used_check,
  add constraint map_preview_budget_minute_used_check check (minute_used >= 0);

-- Both public maps and private previews use the same locked counter and daily caps.
-- Only the checked entry points below can call this function.
create function private.apply_map_request_budget(operation text, request_kind text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  budget private.map_preview_budget;
  checked_at timestamptz;
  checked_day date;
  checked_minute timestamptz;
  permitted boolean := false;
  blocked text;
begin
  if operation is null or operation not in ('status', 'reserve', 'enable', 'disable')
    or (operation = 'reserve' and (request_kind is null or request_kind not in ('tiles', 'metadata', 'search')))
    or (operation <> 'reserve' and request_kind is not null) then
    raise exception 'Invalid map budget operation or category' using errcode = '22023';
  end if;

  select * into strict budget from private.map_preview_budget where singleton for update;
  checked_at := clock_timestamp();
  checked_day := (checked_at at time zone 'UTC')::date;
  checked_minute := date_trunc('minute', checked_at);
  if budget.usage_day <> checked_day then
    budget.usage_day := checked_day;
    budget.day_used := 0;
    budget.unclassified_used := 0;
    budget.tiles_used := 0;
    budget.metadata_used := 0;
    budget.search_used := 0;
  end if;
  if budget.usage_minute <> checked_minute then
    budget.usage_minute := checked_minute;
    budget.minute_used := 0;
  end if;

  if operation in ('enable', 'disable') then
    budget.enabled := operation = 'enable';
    budget.updated_by := auth.uid();
    insert into private.access_events(actor_id, action)
      values (budget.updated_by, case when budget.enabled then 'map_preview_enabled' else 'map_preview_disabled' end);
  elsif operation = 'reserve' then
    blocked := case
      when not budget.enabled then 'paused'
      when request_kind = 'tiles' and budget.tiles_used >= budget.tiles_limit then 'tiles'
      when request_kind = 'metadata' and budget.metadata_used >= budget.metadata_limit then 'metadata'
      when request_kind = 'search' and budget.search_used >= budget.search_limit then 'search'
      when budget.minute_used >= budget.minute_limit then 'minute'
      else null
    end;
    if blocked is null then
      budget.tiles_used := budget.tiles_used + (request_kind = 'tiles')::integer;
      budget.metadata_used := budget.metadata_used + (request_kind = 'metadata')::integer;
      budget.search_used := budget.search_used + (request_kind = 'search')::integer;
      budget.day_used := budget.day_used + 1;
      budget.minute_used := budget.minute_used + 1;
      permitted := true;
    end if;
  end if;

  update private.map_preview_budget set
    enabled = budget.enabled, usage_day = budget.usage_day, day_used = budget.day_used,
    unclassified_used = budget.unclassified_used, tiles_used = budget.tiles_used,
    metadata_used = budget.metadata_used, search_used = budget.search_used,
    usage_minute = budget.usage_minute, minute_used = budget.minute_used,
    updated_by = budget.updated_by, updated_at = checked_at
  where singleton;

  return jsonb_build_object(
    'enabled', budget.enabled, 'allowed', permitted, 'blocked_by', blocked,
    'day_used', budget.day_used, 'unclassified_used', budget.unclassified_used,
    'usage', jsonb_build_object(
      'tiles', jsonb_build_object('used', budget.tiles_used, 'limit', budget.tiles_limit),
      'metadata', jsonb_build_object('used', budget.metadata_used, 'limit', budget.metadata_limit),
      'search', jsonb_build_object('used', budget.search_used, 'limit', budget.search_limit)
    ),
    'minute_used', budget.minute_used, 'minute_limit', budget.minute_limit,
    'checked_at', checked_at, 'resets_at', (budget.usage_day + 1)::timestamp at time zone 'UTC'
  );
end;
$$;
revoke all on function private.apply_map_request_budget(text, text) from public, anon, authenticated;

create or replace function public.map_preview_budget(operation text, request_kind text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  return private.apply_map_request_budget(operation, request_kind);
end;
$$;

create or replace function public.reserve_published_map_request(public_key uuid, edition_id uuid, request_kind text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if request_kind is null or request_kind not in ('tiles', 'metadata') or not exists (
    select 1 from public.projects p
    join public.project_publication_state s on s.project_id = p.id
    join public.project_publications pub on pub.id = s.publication_id
    where p.public_id = public_key and pub.id = edition_id and pub.snapshot->'placement' <> 'null'::jsonb
  ) then
    raise exception 'Public map unavailable' using errcode = '42501';
  end if;
  return private.apply_map_request_budget('reserve', request_kind);
end;
$$;

commit;
