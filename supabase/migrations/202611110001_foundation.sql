-- Phase 1. Apply as the database owner; application users never own these objects.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.memberships (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'sales')),
  created_at timestamptz not null default now(),
  primary key (organisation_id, user_id)
);
create index memberships_user_id_idx on public.memberships(user_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id),
  public_id uuid not null unique default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  status text not null default 'draft' check (status = 'draft'),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, id)
);
create index projects_organisation_id_idx on public.projects(organisation_id);

-- Records authorisation before an Auth invitation is sent. Email delivery may be retried.
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and char_length(email) between 3 and 254),
  role text not null check (role in ('owner', 'sales')),
  invited_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz
);
create unique index invitations_pending_idx on public.invitations(organisation_id, email)
  where accepted_at is null and revoked_at is null;

create table private.access_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  organisation_id uuid references public.organisations(id),
  action text not null,
  target_id uuid,
  created_at timestamptz not null default now()
);

-- SECURITY DEFINER helpers avoid recursive membership RLS. No caller-controlled role claims.
create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;

create function private.can_access_organisation(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_platform_admin() or exists (
    select 1 from public.memberships where organisation_id = target and user_id = (select auth.uid())
  );
$$;

create function private.can_manage_organisation(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_platform_admin() or exists (
    select 1 from public.memberships
    where organisation_id = target and user_id = (select auth.uid()) and role = 'owner'
  );
$$;

alter table public.platform_admins enable row level security;
alter table public.organisations enable row level security;
alter table public.memberships enable row level security;
alter table public.projects enable row level security;
alter table public.invitations enable row level security;
alter table private.access_events enable row level security;

revoke all on public.platform_admins, public.organisations, public.memberships,
  public.projects, public.invitations from anon, authenticated;
grant select on public.platform_admins, public.organisations, public.memberships,
  public.projects, public.invitations to authenticated;
grant insert (organisation_id, name) on public.projects to authenticated;
grant update (name) on public.projects to authenticated;

create policy admin_reads_own_assignment on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));
create policy organisation_visibility on public.organisations for select to authenticated
  using (private.can_access_organisation(id));
create policy membership_visibility on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.can_manage_organisation(organisation_id));
create policy project_visibility on public.projects for select to authenticated
  using (private.can_access_organisation(organisation_id));
create policy project_creation on public.projects for insert to authenticated
  with check (private.can_manage_organisation(organisation_id) and created_by = (select auth.uid()));
create policy project_editing on public.projects for update to authenticated
  using (private.can_manage_organisation(organisation_id))
  with check (private.can_manage_organisation(organisation_id));
create policy invitation_visibility on public.invitations for select to authenticated
  using (private.can_manage_organisation(organisation_id));

create function private.touch_project() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger projects_updated_at before update on public.projects
  for each row execute function private.touch_project();

create function public.create_organisation(organisation_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  insert into public.organisations(name, created_by)
    values (trim(organisation_name), auth.uid()) returning id into new_id;
  insert into private.access_events(actor_id, organisation_id, action, target_id)
    values (auth.uid(), new_id, 'organisation_created', new_id);
  return new_id;
end;
$$;

create function public.reserve_invitation(target_organisation uuid, invite_email text, invite_role text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare invitation_id uuid;
begin
  if not private.can_manage_organisation(target_organisation) then
    raise exception 'Workspace owner access required' using errcode = '42501';
  end if;
  if invite_role not in ('owner', 'sales') or invite_role is null then
    raise exception 'Invalid role' using errcode = '22023';
  end if;
  if invite_role = 'owner' and not private.is_platform_admin() then
    raise exception 'Only platform admins can invite owners' using errcode = '42501';
  end if;
  -- A retry must not let an owner rewrite an existing owner invitation as sales.
  if exists(select 1 from public.invitations where organisation_id = target_organisation
    and email = lower(trim(invite_email)) and role = 'owner'
    and accepted_at is null and revoked_at is null) and not private.is_platform_admin() then
    raise exception 'Only platform admins can modify owner invitations' using errcode = '42501';
  end if;
  insert into public.invitations(organisation_id, email, role, invited_by)
    values (target_organisation, lower(trim(invite_email)), invite_role, auth.uid())
    on conflict (organisation_id, email) where accepted_at is null and revoked_at is null
    do update set role = excluded.role, invited_by = excluded.invited_by,
      expires_at = now() + interval '7 days'
    returning id into invitation_id;
  insert into private.access_events(actor_id, organisation_id, action, target_id)
    values (auth.uid(), target_organisation, 'invitation_reserved', invitation_id);
  return invitation_id;
end;
$$;

create function public.revoke_invitation(invitation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare invitation public.invitations;
begin
  select * into invitation from public.invitations where id = invitation_id for update;
  if not found or not private.can_manage_organisation(invitation.organisation_id)
    or (invitation.role = 'owner' and not private.is_platform_admin()) then
    raise exception 'Invitation access denied' using errcode = '42501';
  end if;
  update public.invitations set revoked_at = now() where id = invitation_id and accepted_at is null;
  insert into private.access_events(actor_id, organisation_id, action, target_id)
    values (auth.uid(), invitation.organisation_id, 'invitation_revoked', invitation_id);
end;
$$;

create function public.accept_my_invitations() returns integer
language plpgsql security definer set search_path = '' as $$
declare verified_email text; invitation public.invitations; accepted_count integer := 0;
begin
  -- Read the confirmed Auth identity, never editable user_metadata or an unverified new email.
  select lower(email) into verified_email from auth.users
    where id = auth.uid() and email_confirmed_at is not null;
  if verified_email is null then return 0; end if;
  for invitation in select * from public.invitations
    where email = verified_email and accepted_at is null and revoked_at is null
      and expires_at > now() for update
  loop
    insert into public.memberships(organisation_id, user_id, role)
      values (invitation.organisation_id, auth.uid(), invitation.role)
      on conflict (organisation_id, user_id) do nothing;
    update public.invitations set accepted_at = now() where id = invitation.id;
    insert into private.access_events(actor_id, organisation_id, action, target_id)
      values (auth.uid(), invitation.organisation_id, 'invitation_accepted', invitation.id);
    accepted_count := accepted_count + 1;
  end loop;
  return accepted_count;
end;
$$;

revoke all on function private.is_platform_admin(), private.can_access_organisation(uuid),
  private.can_manage_organisation(uuid), private.touch_project() from public, anon, authenticated;
grant execute on function private.is_platform_admin(), private.can_access_organisation(uuid),
  private.can_manage_organisation(uuid) to authenticated;
revoke all on function public.create_organisation(text), public.reserve_invitation(uuid, text, text),
  public.revoke_invitation(uuid), public.accept_my_invitations() from public, anon, authenticated;
grant execute on function public.create_organisation(text), public.reserve_invitation(uuid, text, text),
  public.revoke_invitation(uuid), public.accept_my_invitations() to authenticated;

commit;
