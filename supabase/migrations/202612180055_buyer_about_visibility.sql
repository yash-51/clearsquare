begin;

alter table public.projects
  add column buyer_show_about boolean not null default true;

-- Keep the original signature available during the app rollout.
create function public.save_project_controls(
  target_project uuid, expected_updated_at timestamptz,
  buyer_show_status boolean, buyer_show_enquiries boolean,
  buyer_show_intro_animation boolean, map_disabled_for_testing boolean,
  buyer_show_about boolean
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
      map_disabled_for_testing = $6,
      buyer_show_about = $7
  where p.id = target_project and p.updated_at = expected_updated_at
  returning p.public_id into saved_public_id;
  return saved_public_id;
end;
$$;

revoke all on function public.save_project_controls(uuid,timestamptz,boolean,boolean,boolean,boolean,boolean)
  from public, anon, authenticated;
grant execute on function public.save_project_controls(uuid,timestamptz,boolean,boolean,boolean,boolean,boolean)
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
    'mapDisabledForTesting', p.map_disabled_for_testing,
    'about', p.buyer_show_about
  ) into visibility
  from public.projects p where p.public_id = public_key;
  return jsonb_set(result, '{data,buyerVisibility}', visibility);
end;
$$;

commit;
