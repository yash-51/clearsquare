begin;
create table public.enquiries (
  id uuid primary key default gen_random_uuid(), organisation_id uuid not null, project_id uuid not null,
  revision_id uuid not null, plot_id uuid,
  foreign key(organisation_id,project_id,revision_id) references public.layout_revisions(organisation_id,project_id,id),
  foreign key(revision_id,plot_id) references public.plot_geometries(layout_revision_id,plot_id),
  name text not null check(length(trim(name)) between 2 and 120),
  phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text not null default '' check(length(email)<=254 and (email='' or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  message text not null default '' check(length(message)<=2000),
  consent_at timestamptz not null default now(), consent_version text not null default 'contact-v1' check(consent_version='contact-v1'),
  source text not null default 'private_preview' check(source='private_preview'),
  created_by uuid not null references auth.users(id), request_key uuid not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  status text not null default 'new' check(status in ('new','contacted','visit_scheduled','closed')),
  version integer not null default 1 check(version>0), updated_by uuid not null references auth.users(id),
  unique(created_by,request_key)
);
create index enquiries_project_created_idx on public.enquiries(project_id,created_at desc);
create index enquiries_rate_idx on public.enquiries(created_by,project_id,created_at);
create table public.enquiry_events (
  id uuid primary key default gen_random_uuid(), enquiry_id uuid not null references public.enquiries(id),
  organisation_id uuid not null references public.organisations(id), actor_id uuid not null references auth.users(id),
  before_status text not null, after_status text not null, version integer not null,
  request_key uuid not null, created_at timestamptz not null default now(), unique(actor_id,request_key)
);
alter table public.enquiries enable row level security;
alter table public.enquiry_events enable row level security;
revoke all on public.enquiries,public.enquiry_events from public,anon,authenticated;
grant select on public.enquiries,public.enquiry_events to authenticated;
create policy enquiries_read on public.enquiries for select to authenticated using(private.can_access_organisation(organisation_id));
create policy enquiry_events_read on public.enquiry_events for select to authenticated using(private.can_access_organisation(organisation_id));
-- Private previews are authenticated. Public buyer collection will be enabled only
-- against a published project snapshot, not by exposing unpublished draft data.
create function public.submit_enquiry(target_project uuid,target_revision uuid,target_plot uuid,
  buyer_name text,buyer_phone text,buyer_email text,buyer_message text,contact_consent boolean,request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.layout_revisions; prior public.enquiries; saved uuid;
begin
  select * into r from public.layout_revisions where id=target_revision and project_id=target_project;
  if auth.uid() is null or r.id is null or not private.can_access_organisation(r.organisation_id)
    or not (r.status='reviewed' or (r.status='ready_for_review' and private.can_manage_organisation(r.organisation_id))) then
    raise exception 'Preview access denied' using errcode='42501'; end if;
  if request_id is null or contact_consent is distinct from true then raise exception 'Contact permission is required' using errcode='22023'; end if;
  if target_plot is not null and not exists(select 1 from public.plot_geometries g join public.plots p on p.id=g.plot_id
    where g.layout_revision_id=r.id and g.plot_id=target_plot and p.retired_at is null) then
    raise exception 'Unknown plot' using errcode='22023'; end if;
  -- Project lock serialises duplicate retries and rate-limit checks.
  perform 1 from public.projects where id=target_project for update;
  select * into prior from public.enquiries where created_by=auth.uid() and request_key=request_id;
  if found then
    if prior.project_id<>target_project or prior.revision_id<>target_revision or prior.plot_id is distinct from target_plot
      or prior.name is distinct from trim(buyer_name) or prior.phone is distinct from buyer_phone
      or prior.email is distinct from coalesce(trim(buyer_email),'') or prior.message is distinct from coalesce(trim(buyer_message),'') then
      raise exception 'Request key already used' using errcode='22023'; end if;
    return prior.id;
  end if;
  if (select count(*) from public.enquiries where created_by=auth.uid() and project_id=target_project and created_at>now()-interval '1 minute')>=5
    or (select count(*) from public.enquiries where created_by=auth.uid() and project_id=target_project and created_at>now()-interval '1 day')>=20 then
    raise exception 'Please wait before sending another enquiry' using errcode='54000'; end if;
  insert into public.enquiries(organisation_id,project_id,revision_id,plot_id,name,phone,email,message,created_by,updated_by,request_key)
    values(r.organisation_id,target_project,target_revision,target_plot,trim(buyer_name),buyer_phone,
      coalesce(trim(buyer_email),''),coalesce(trim(buyer_message),''),auth.uid(),auth.uid(),request_id) returning id into saved;
  return saved;
end;
$$;
create function public.update_enquiry_status(target_enquiry uuid,new_status text,expected_version integer,request_id uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare lead public.enquiries; prior public.enquiry_events;
begin
  select * into lead from public.enquiries where id=target_enquiry for update;
  if auth.uid() is null or lead.id is null or not private.can_access_organisation(lead.organisation_id) then
    raise exception 'Enquiry access denied' using errcode='42501'; end if;
  if new_status is null or new_status not in ('new','contacted','visit_scheduled','closed') or request_id is null then
    raise exception 'Invalid status' using errcode='22023'; end if;
  select * into prior from public.enquiry_events where actor_id=auth.uid() and request_key=request_id;
  if found then
    if prior.enquiry_id<>target_enquiry or prior.after_status<>new_status or prior.version<>expected_version+1 then
      raise exception 'Request key already used' using errcode='22023'; end if;
    return prior.version;
  end if;
  if expected_version is null or lead.version<>expected_version then
    raise exception 'Enquiry changed. Reload before saving.' using errcode='40001'; end if;
  update public.enquiries set status=new_status,version=version+1,updated_at=clock_timestamp(),updated_by=auth.uid() where id=lead.id;
  insert into public.enquiry_events(enquiry_id,organisation_id,actor_id,before_status,after_status,version,request_key)
    values(lead.id,lead.organisation_id,auth.uid(),lead.status,new_status,lead.version+1,request_id);
  return lead.version+1;
end;
$$;
revoke all on function public.submit_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid),public.update_enquiry_status(uuid,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.submit_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid),public.update_enquiry_status(uuid,text,integer,uuid) to authenticated;
commit;
