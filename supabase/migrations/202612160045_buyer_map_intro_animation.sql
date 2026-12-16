begin;

alter table public.projects
  add column buyer_show_intro_animation boolean not null default true;
grant insert (buyer_show_intro_animation), update (buyer_show_intro_animation)
  on public.projects to authenticated;

-- The edition snapshot stays immutable; visibility preferences are overlaid live,
-- following the status and enquiry settings added in migration 044.
alter function public.published_project(uuid) set schema private;
alter function private.published_project(uuid) rename to published_project_before_intro_animation;
revoke all on function private.published_project_before_intro_animation(uuid) from public,anon,authenticated;
create function public.published_project(public_key uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; status_visible boolean; enquiry_visible boolean; intro_visible boolean;
begin
  result:=private.published_project_before_intro_animation(public_key);
  if result is null then return null; end if;
  select buyer_show_status,buyer_show_enquiries,buyer_show_intro_animation
    into status_visible,enquiry_visible,intro_visible
    from public.projects where public_id=public_key;
  return jsonb_set(result,'{data,buyerVisibility}',jsonb_build_object(
    'status',status_visible,'enquiries',enquiry_visible,'introAnimation',intro_visible));
end;
$$;

revoke all on function public.published_project(uuid) from public,anon,authenticated;
grant execute on function public.published_project(uuid) to anon,authenticated;
commit;
