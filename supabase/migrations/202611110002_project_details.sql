begin;

alter table public.projects
  add column description text not null default '' check (char_length(description) <= 4000),
  add column location_label text not null default '' check (char_length(location_label) <= 200),
  add column entrance_latitude double precision check (entrance_latitude between -90 and 90),
  add column entrance_longitude double precision check (entrance_longitude between -180 and 180),
  add column contact_name text not null default '' check (char_length(contact_name) <= 120),
  add column contact_phone text not null default '' check (contact_phone = '' or contact_phone ~ '^\+?[0-9 ()-]{7,25}$'),
  add column contact_email text not null default '' check (char_length(contact_email) <= 254),
  add column whatsapp_phone text not null default '' check (whatsapp_phone = '' or whatsapp_phone ~ '^\+?[0-9]{7,15}$'),
  add column highlights text not null default '' check (char_length(highlights) <= 2000),
  add column accent_color text not null default '#255e4c' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  add column area_unit text not null default 'sq_ft' check (area_unit in ('sq_ft', 'sq_yd', 'sq_m')),
  add column show_prices boolean not null default false,
  add column perspective_enabled boolean not null default true,
  add constraint project_entrance_pair check ((entrance_latitude is null) = (entrance_longitude is null));

-- Existing owner/admin RLS remains authoritative; no access to immutable IDs or publication state.
grant insert (description, location_label, entrance_latitude, entrance_longitude,
  contact_name, contact_phone, contact_email, whatsapp_phone, highlights,
  accent_color, area_unit, show_prices, perspective_enabled) on public.projects to authenticated;
grant update (description, location_label, entrance_latitude, entrance_longitude,
  contact_name, contact_phone, contact_email, whatsapp_phone, highlights,
  accent_color, area_unit, show_prices, perspective_enabled) on public.projects to authenticated;

create function private.audit_project_content() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.access_events(actor_id, organisation_id, action, target_id)
    values (auth.uid(), new.organisation_id,
      case when tg_op = 'INSERT' then 'project_created' else 'project_updated' end, new.id);
  return new;
end;
$$;
revoke all on function private.audit_project_content() from public, anon, authenticated;
create trigger projects_content_audit after insert or update on public.projects
  for each row execute function private.audit_project_content();

commit;
