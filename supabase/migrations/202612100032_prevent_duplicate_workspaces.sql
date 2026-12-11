begin;

create or replace function public.create_organisation(organisation_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
  display_name text := btrim(organisation_name);
  normalised_name text := lower(display_name);
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  if display_name is null or char_length(display_name) not between 2 and 120 then
    raise exception 'Use a workspace name between 2 and 120 characters' using errcode = '22023';
  end if;

  -- Serialize same-name submissions while keeping existing workspace records intact.
  perform pg_advisory_xact_lock(hashtextextended('clearsquare-workspace:' || normalised_name, 0));
  if exists (
    select 1 from public.organisations where lower(btrim(name)) = normalised_name
  ) then
    raise exception 'A workspace with this name already exists' using errcode = '23505';
  end if;

  insert into public.organisations(name, created_by)
    values (display_name, auth.uid()) returning id into new_id;
  insert into private.access_events(actor_id, organisation_id, action, target_id)
    values (auth.uid(), new_id, 'organisation_created', new_id);
  return new_id;
end;
$$;

commit;
