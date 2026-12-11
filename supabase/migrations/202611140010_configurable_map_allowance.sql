begin;
-- Operator maintenance can temporarily increase the daily allowance without
-- resetting usage. Restoring 1,000 retains counts above the restored limit.
-- No client table grants or public limit-changing RPC are introduced.
alter table private.map_preview_budget add column day_limit integer not null default 1000 check(day_limit in (1000,2000));
alter table private.map_preview_budget drop constraint map_preview_budget_day_used_check;
alter table private.map_preview_budget add constraint map_preview_budget_day_used_check check(day_used between 0 and 2000);
create or replace function public.map_preview_budget(operation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b private.map_preview_budget; checked_at timestamptz; permitted boolean:=false;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode='42501';
  end if;
  if operation is null or operation not in ('status','reserve','enable','disable') then
    raise exception 'Invalid map budget operation' using errcode='22023';
  end if;
  select * into strict b from private.map_preview_budget where singleton for update;
  checked_at:=clock_timestamp();
  if b.usage_day<>(checked_at at time zone 'UTC')::date then
    b.usage_day:=(checked_at at time zone 'UTC')::date; b.day_used:=0;
  end if;
  if b.usage_minute<>date_trunc('minute',checked_at) then
    b.usage_minute:=date_trunc('minute',checked_at); b.minute_used:=0;
  end if;
  if operation in ('enable','disable') then
    b.enabled:=(operation='enable');
    b.updated_by:=auth.uid();
    insert into private.access_events(actor_id,action)
      values(auth.uid(),case when b.enabled then 'map_preview_enabled' else 'map_preview_disabled' end);
  elsif operation='reserve' and b.enabled and b.day_used<b.day_limit and b.minute_used<120 then
    b.day_used:=b.day_used+1; b.minute_used:=b.minute_used+1; permitted:=true;
  end if;
  update private.map_preview_budget set enabled=b.enabled,usage_day=b.usage_day,day_used=b.day_used,
    usage_minute=b.usage_minute,minute_used=b.minute_used,updated_by=b.updated_by,updated_at=checked_at
    where singleton;
  return jsonb_build_object('enabled',b.enabled,'allowed',permitted,'day_used',b.day_used,
    'day_limit',b.day_limit,'minute_used',b.minute_used,'minute_limit',120,
    'resets_at',((b.usage_day+1)::timestamp at time zone 'UTC'));
end;
$$;
commit;
