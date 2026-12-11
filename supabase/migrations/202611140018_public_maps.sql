begin;
-- Public map requests share every operator pause, category cap and minute cap.
create function public.reserve_published_map_request(public_key uuid,edition_id uuid,request_kind text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare operation text:='reserve'; b private.map_preview_budget; checked_at timestamptz; permitted boolean:=false; blocked text:=null;
begin
  if request_kind not in ('tiles','metadata') or request_kind is null or not exists(
    select 1 from public.projects p join public.project_publication_state s on s.project_id=p.id
      join public.project_publications pub on pub.id=s.publication_id
      where p.public_id=public_key and pub.id=edition_id and pub.snapshot->'placement'<>'null'::jsonb) then
    raise exception 'Public map unavailable' using errcode='42501';
  end if;
  if operation is null or operation not in ('status','reserve','enable','disable')
    or (operation='reserve' and (request_kind is null or request_kind not in ('tiles','metadata','search')))
    or (operation<>'reserve' and request_kind is not null) then
    raise exception 'Invalid map budget operation or category' using errcode='22023';
  end if;
  select * into strict b from private.map_preview_budget where singleton for update;
  checked_at:=clock_timestamp();
  if b.usage_day<>(checked_at at time zone 'UTC')::date then
    b.usage_day:=(checked_at at time zone 'UTC')::date;
    b.day_used:=0; b.unclassified_used:=0; b.tiles_used:=0; b.metadata_used:=0; b.search_used:=0;
  end if;
  if b.usage_minute<>date_trunc('minute',checked_at) then
    b.usage_minute:=date_trunc('minute',checked_at); b.minute_used:=0;
  end if;
  if operation in ('enable','disable') then
    b.enabled:=(operation='enable'); b.updated_by:=auth.uid();
    insert into private.access_events(actor_id,action)
      values(auth.uid(),case when b.enabled then 'map_preview_enabled' else 'map_preview_disabled' end);
  elsif operation='reserve' then
    blocked:=case
      when not b.enabled then 'paused'
      when request_kind='tiles' and b.tiles_used>=b.tiles_limit then 'tiles'
      when request_kind='metadata' and b.metadata_used>=b.metadata_limit then 'metadata'
      when request_kind='search' and b.search_used>=b.search_limit then 'search'
      when b.minute_used>=120 then 'minute'
      else null end;
    if blocked is null then
      b.tiles_used:=b.tiles_used+case when request_kind='tiles' then 1 else 0 end;
      b.metadata_used:=b.metadata_used+case when request_kind='metadata' then 1 else 0 end;
      b.search_used:=b.search_used+case when request_kind='search' then 1 else 0 end;
      b.day_used:=b.day_used+1; b.minute_used:=b.minute_used+1; permitted:=true;
    end if;
  end if;
  update private.map_preview_budget set enabled=b.enabled,usage_day=b.usage_day,day_used=b.day_used,
    unclassified_used=b.unclassified_used,tiles_used=b.tiles_used,metadata_used=b.metadata_used,search_used=b.search_used,
    usage_minute=b.usage_minute,minute_used=b.minute_used,updated_by=b.updated_by,updated_at=checked_at
    where singleton;
  return jsonb_build_object('enabled',b.enabled,'allowed',permitted,'blocked_by',blocked,'day_used',b.day_used,
    'unclassified_used',b.unclassified_used,'usage',jsonb_build_object(
      'tiles',jsonb_build_object('used',b.tiles_used,'limit',b.tiles_limit),
      'metadata',jsonb_build_object('used',b.metadata_used,'limit',b.metadata_limit),
      'search',jsonb_build_object('used',b.search_used,'limit',b.search_limit)),
    'minute_used',b.minute_used,'minute_limit',120,'checked_at',checked_at,
    'resets_at',((b.usage_day+1)::timestamp at time zone 'UTC'));
end;
$$;
revoke all on function public.reserve_published_map_request(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_published_map_request(uuid,uuid,text) to anon,authenticated;
grant usage on schema private to anon;
revoke all on function private.is_published_asset(text) from public,anon,authenticated;
grant execute on function private.is_published_asset(text) to anon;
commit;
