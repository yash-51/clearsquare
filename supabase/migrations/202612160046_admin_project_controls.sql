begin;

alter table public.projects
  add column map_disabled_for_testing boolean not null default false;

revoke insert (buyer_show_status, buyer_show_enquiries, buyer_show_intro_animation),
  update (buyer_show_status, buyer_show_enquiries, buyer_show_intro_animation)
  on public.projects from authenticated;

create function public.save_project_controls(
  target_project uuid, expected_updated_at timestamptz,
  buyer_show_status boolean, buyer_show_enquiries boolean,
  buyer_show_intro_animation boolean, map_disabled_for_testing boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare saved_public_id uuid;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  update public.projects as p
  set buyer_show_status = $3,
      buyer_show_enquiries = $4,
      buyer_show_intro_animation = $5,
      map_disabled_for_testing = $6
  where p.id = target_project and p.updated_at = expected_updated_at
  returning p.public_id into saved_public_id;
  return saved_public_id;
end;
$$;

revoke all on function public.save_project_controls(uuid,timestamptz,boolean,boolean,boolean,boolean)
  from public, anon, authenticated;
grant execute on function public.save_project_controls(uuid,timestamptz,boolean,boolean,boolean,boolean)
  to authenticated;

create or replace function public.published_project(public_key uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; visibility jsonb;
begin
  result := private.published_project_before_intro_animation(public_key);
  if result is null then return null; end if;
  select jsonb_build_object(
    'status', p.buyer_show_status,
    'enquiries', p.buyer_show_enquiries,
    'introAnimation', p.buyer_show_intro_animation,
    'mapDisabledForTesting', p.map_disabled_for_testing
  ) into visibility
  from public.projects p where p.public_id = public_key;
  return jsonb_set(result, '{data,buyerVisibility}', visibility);
end;
$$;

-- Existing public viewer sessions also stop using Google once the project is paused.
create or replace function public.reserve_published_map_request(
  public_key uuid, edition_id uuid, request_kind text
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if request_kind is null or request_kind not in ('tiles', 'metadata') or not exists (
    select 1 from public.projects p
    join public.project_publication_state s on s.project_id = p.id
    join public.project_publications pub on pub.id = s.publication_id
    where p.public_id = public_key and pub.id = edition_id
      and pub.snapshot->'placement' <> 'null'::jsonb
      and not p.map_disabled_for_testing
  ) then
    raise exception 'Public map unavailable' using errcode = '42501';
  end if;
  return private.apply_map_request_budget('reserve', request_kind);
end;
$$;

commit;
