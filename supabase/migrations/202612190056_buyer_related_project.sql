begin;

alter table public.projects
  add column buyer_related_project_id uuid references public.projects(id) on delete set null,
  add column buyer_developer_name text
    check (char_length(buyer_developer_name) between 1 and 100);

update public.projects
set buyer_developer_name = 'Shubhlaxmi Developers'
where id = '39fda00f-39c2-47a5-a77d-4c5b87b52d19' and buyer_developer_name is null;

create function public.save_buyer_related_project(
  target_project uuid, expected_updated_at timestamptz, related_project uuid, developer_name text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare saved_public_id uuid;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  if $3 is not null and not exists (
    select 1 from public.projects source
    join public.projects related on related.organisation_id = source.organisation_id
    join public.project_publication_state state on state.project_id = related.id
    where source.id = $1 and related.id = $3 and related.id <> source.id
      and state.publication_id is not null
  ) then
    raise exception 'Choose another published project in this workspace' using errcode = '22023';
  end if;

  update public.projects as p
  set buyer_related_project_id = $3, buyer_developer_name = nullif(btrim($4), '')
  where p.id = $1 and p.updated_at = $2
  returning p.public_id into saved_public_id;
  return saved_public_id;
end;
$$;

revoke all on function public.save_buyer_related_project(uuid,timestamptz,uuid,text)
  from public, anon, authenticated;
grant execute on function public.save_buyer_related_project(uuid,timestamptz,uuid,text)
  to authenticated;

create or replace function public.published_project(public_key uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; visibility jsonb; related_card jsonb;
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

  select jsonb_build_object(
    'publicId', related.public_id,
    'name', edition.snapshot #>> '{data,project,name}',
    'location', coalesce(edition.snapshot #>> '{data,project,location_label}', ''),
    'developerName', coalesce(source.buyer_developer_name, nullif(result #>> '{data,project,contact_name}', ''), ''),
    'photoId', (
      select asset->>'id'
      from jsonb_array_elements(edition.snapshot #> '{data,assets}') with ordinality as photos(asset, position)
      where asset->>'kind' = 'photo'
      order by position
      limit 1
    )
  ) into related_card
  from public.projects source
  join public.projects related on related.id = source.buyer_related_project_id
    and related.organisation_id = source.organisation_id and related.id <> source.id
  join public.project_publication_state state on state.project_id = related.id
  join public.project_publications edition on edition.id = state.publication_id
    and edition.project_id = related.id
  where source.public_id = public_key;

  result := jsonb_set(result, '{data,buyerVisibility}', visibility);
  return jsonb_set(result, '{data,relatedProject}', coalesce(related_card, 'null'::jsonb));
end;
$$;

commit;
