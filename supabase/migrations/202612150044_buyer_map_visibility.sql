begin;

alter table public.projects
  add column buyer_show_status boolean not null default true,
  add column buyer_show_enquiries boolean not null default true;
grant insert (buyer_show_status,buyer_show_enquiries), update (buyer_show_status,buyer_show_enquiries)
  on public.projects to authenticated;

-- Start Sahyadri with the requested buyer presentation. Other projects retain their settings.
update public.projects set buyer_show_status=false,buyer_show_enquiries=false
where id='88a86eaf-4b13-4cc9-a1b6-fea46214208f';

-- Keep the existing edition/decorations/dimension adapters and their validation intact.
alter function public.published_project(uuid) set schema private;
alter function private.published_project(uuid) rename to published_project_before_visibility;
revoke all on function private.published_project_before_visibility(uuid) from public,anon,authenticated;
create function public.published_project(public_key uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; status_visible boolean; enquiry_visible boolean;
begin
  result:=private.published_project_before_visibility(public_key);
  if result is null then return null; end if;
  select buyer_show_status,buyer_show_enquiries into status_visible,enquiry_visible
    from public.projects where public_id=public_key;
  return jsonb_set(result,'{data,buyerVisibility}',jsonb_build_object(
    'status',status_visible,'enquiries',enquiry_visible));
end;
$$;

alter function public.published_inventory(uuid,uuid) set schema private;
alter function private.published_inventory(uuid,uuid) rename to published_inventory_before_visibility;
revoke all on function private.published_inventory_before_visibility(uuid,uuid) from public,anon,authenticated;
create function public.published_inventory(public_key uuid,edition_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; visible boolean;
begin
  result:=private.published_inventory_before_visibility(public_key,edition_id);
  select buyer_show_status into visible from public.projects where public_id=public_key;
  if visible is distinct from true then
    result:=jsonb_set(result,'{plots}',coalesce((select jsonb_agg(
      plot || jsonb_build_object('status','unknown','inventory_updated_at',null)
      order by ordinal)
      from jsonb_array_elements(result->'plots') with ordinality as items(plot,ordinal)), '[]'::jsonb));
  end if;
  return result;
end;
$$;

-- Call the public wrapper by name so polling cannot return an unmasked old function OID.
create or replace function public.poll_published_inventory(public_key uuid,edition_id uuid,known_version text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare current_version text;
begin
  select pub.id::text || ':' || coalesce(v.version::text,'initial') || ':' ||
    (p.show_prices and coalesce((pub.snapshot->>'showPrices')::boolean,false))::text || ':' ||
    p.buyer_show_status::text || ':' || p.buyer_show_enquiries::text
  into current_version from public.projects p
  join public.project_publication_state s on s.project_id=p.id
  join public.project_publications pub on pub.id=s.publication_id
  left join private.project_inventory_versions v on v.project_id=p.id
  where p.public_id=public_key and pub.id=edition_id;
  if current_version is null then raise exception 'Publication unavailable. Reopen the buyer link.' using errcode='42501'; end if;
  if known_version=current_version then return jsonb_build_object('version',current_version,'checked_at',statement_timestamp()); end if;
  return public.published_inventory(public_key,edition_id) || jsonb_build_object('version',current_version);
end;
$$;

alter function public.submit_public_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid) set schema private;
alter function private.submit_public_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid) rename to submit_public_enquiry_before_visibility;
revoke all on function private.submit_public_enquiry_before_visibility(uuid,uuid,uuid,text,text,text,text,boolean,uuid) from public,anon,authenticated;
create function public.submit_public_enquiry(public_key uuid,edition_id uuid,target_plot uuid,
  buyer_name text,buyer_phone text,buyer_email text,buyer_message text,contact_consent boolean,request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare visible boolean;
begin
  select buyer_show_enquiries into visible from public.projects where public_id=public_key for update;
  if visible is distinct from true then raise exception 'Enquiries are unavailable for this project.' using errcode='42501'; end if;
  return private.submit_public_enquiry_before_visibility(public_key,edition_id,target_plot,
    buyer_name,buyer_phone,buyer_email,buyer_message,contact_consent,request_id);
end;
$$;
revoke all on function public.published_project(uuid),public.published_inventory(uuid,uuid),
  public.submit_public_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid) from public,anon,authenticated;
grant execute on function public.published_project(uuid),public.published_inventory(uuid,uuid),
  public.submit_public_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid) to anon,authenticated;
commit;
