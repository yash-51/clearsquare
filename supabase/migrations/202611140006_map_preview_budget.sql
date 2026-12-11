begin;
-- One locked, persistent allowance for this application's operator previews, across processes.
-- This counts attempted tile/viewport requests, not currency and not direct use of the Google key.
create table private.map_preview_budget (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  usage_day date not null default (now() at time zone 'UTC')::date,
  day_used integer not null default 0 check(day_used between 0 and 1000),
  usage_minute timestamptz not null default date_trunc('minute',now()),
  minute_used integer not null default 0 check(minute_used between 0 and 120),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into private.map_preview_budget(singleton) values(true);
alter table private.map_preview_budget enable row level security;
revoke all on private.map_preview_budget from public,anon,authenticated;

create function public.map_preview_budget(operation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b private.map_preview_budget; checked_at timestamptz:=clock_timestamp(); permitted boolean:=false;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode='42501';
  end if;
  if operation is null or operation not in ('status','reserve','enable','disable') then
    raise exception 'Invalid map budget operation' using errcode='22023';
  end if;
  select * into strict b from private.map_preview_budget where singleton for update;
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
  elsif operation='reserve' and b.enabled and b.day_used<1000 and b.minute_used<120 then
    b.day_used:=b.day_used+1; b.minute_used:=b.minute_used+1; permitted:=true;
  end if;
  update private.map_preview_budget set enabled=b.enabled,usage_day=b.usage_day,day_used=b.day_used,
    usage_minute=b.usage_minute,minute_used=b.minute_used,updated_by=b.updated_by,updated_at=checked_at
    where singleton;
  return jsonb_build_object('enabled',b.enabled,'allowed',permitted,'day_used',b.day_used,
    'day_limit',1000,'minute_used',b.minute_used,'minute_limit',120,
    'resets_at',((b.usage_day+1)::timestamp at time zone 'UTC'));
end;
$$;
revoke all on function public.map_preview_budget(text) from public,anon,authenticated;
grant execute on function public.map_preview_budget(text) to authenticated;
commit;
