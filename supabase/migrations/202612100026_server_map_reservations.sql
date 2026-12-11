begin;

-- Public map routes validate the map claim before reserving quota with a server credential.
revoke all on function public.reserve_published_map_request(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_published_map_request(uuid, uuid, text) to service_role;

commit;
