begin;

-- The buyer visibility flags are hashed into the middle segment so the version keeps the
-- <publication>:<initial|uuid>:<showPrices> shape that the web app's inventoryVersion parser accepts.
-- Requires 202612150044_buyer_map_visibility.sql (buyer_show_status, buyer_show_enquiries).
create or replace function public.poll_published_inventory(public_key uuid, edition_id uuid, known_version text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare current_version text;
begin
  select pub.id::text || ':' ||
         md5(coalesce(v.version::text, 'initial') || ':' || p.buyer_show_status::text || ':' || p.buyer_show_enquiries::text)::uuid::text || ':' ||
         (p.show_prices and coalesce((pub.snapshot->>'showPrices')::boolean, false))::text
  into current_version
  from public.projects p
  join public.project_publication_state s on s.project_id = p.id
  join public.project_publications pub on pub.id = s.publication_id
  left join private.project_inventory_versions v on v.project_id = p.id
  where p.public_id = public_key and pub.id = edition_id;

  if current_version is null then
    raise exception 'Publication unavailable. Reopen the buyer link.' using errcode = '42501';
  end if;
  if known_version = current_version then
    return jsonb_build_object('version', current_version, 'checked_at', statement_timestamp());
  end if;
  return public.published_inventory(public_key, edition_id)
      || jsonb_build_object('version', current_version);
end;
$$;

commit;
