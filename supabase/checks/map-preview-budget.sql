-- Run as the SQL Editor database owner after migration 011. All test writes roll back.
begin;
do $$
declare result jsonb; admin_id uuid; saved_total integer;
begin
  select user_id into strict admin_id from public.platform_admins limit 1;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  result:=public.map_preview_budget('status'); saved_total:=(result->>'day_used')::integer;
  result:=public.map_preview_budget('status');
  if (result->>'day_used')::integer<>saved_total then raise exception 'Status consumed usage'; end if;
  update private.map_preview_budget set enabled=true,tiles_used=tiles_limit,
    day_used=unclassified_used+tiles_limit+metadata_used+search_used,minute_used=0,
    usage_minute=date_trunc('minute',clock_timestamp());
  result:=public.map_preview_budget('reserve','tiles');
  if result->>'blocked_by'<>'tiles' then raise exception 'Tile limit failed'; end if;
  result:=public.map_preview_budget('reserve','search');
  if not (result->>'allowed')::boolean then raise exception 'Tiles blocked search'; end if;
  perform public.map_preview_budget('disable');
  result:=public.map_preview_budget('reserve','metadata');
  if result->>'blocked_by'<>'paused' then raise exception 'Pause failed'; end if;
  if has_table_privilege('authenticated','private.map_preview_budget','SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Counter table exposed'; end if;
  if has_function_privilege('anon','public.map_preview_budget(text,text)','EXECUTE') then
    raise exception 'Anonymous allowance access'; end if;
end;
$$;
select 'Category limits, independent search, pause, preservation and permissions passed; test changes rolled back.' as result;
rollback;
