begin;
alter table public.enquiries drop constraint enquiries_source_check;
alter table public.enquiries add constraint enquiries_source_check check(source in ('private_preview','public_buyer'));
alter table public.enquiries alter column created_by drop not null, alter column updated_by drop not null;
alter table public.enquiries add column publication_id uuid references public.project_publications(id);
alter table public.enquiries add constraint enquiry_actor_source check((source='private_preview' and created_by is not null and publication_id is null) or (source='public_buyer' and created_by is null and publication_id is not null));
create unique index public_enquiry_request_idx on public.enquiries(publication_id,request_key) where source='public_buyer';
create index public_enquiry_phone_rate_idx on public.enquiries(project_id,phone,created_at) where source='public_buyer';
create function public.submit_public_enquiry(public_key uuid,edition_id uuid,target_plot uuid,buyer_name text,buyer_phone text,buyer_email text,buyer_message text,contact_consent boolean,request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare b public.project_publications; p public.projects; prior public.enquiries; saved uuid;
begin
  select * into p from public.projects where public_id=public_key for update;
  select pub.* into b from public.project_publications pub join public.project_publication_state s on s.publication_id=pub.id
    where s.project_id=p.id and pub.id=edition_id;
  if b.id is null then raise exception 'Public page unavailable. Reopen the buyer link.' using errcode='42501'; end if;
  if request_id is null or contact_consent is distinct from true then raise exception 'Consent required' using errcode='22023'; end if;
  if target_plot is not null and not exists(select 1 from public.plot_geometries g join public.plots pi on pi.id=g.plot_id
    where g.layout_revision_id=b.revision_id and g.plot_id=target_plot and pi.retired_at is null) then raise exception 'Unknown plot' using errcode='22023'; end if;
  select * into prior from public.enquiries where publication_id=b.id and request_key=request_id;
  if found then
    if prior.plot_id is distinct from target_plot or prior.name is distinct from trim(buyer_name) or prior.phone is distinct from buyer_phone
      or prior.email is distinct from coalesce(trim(buyer_email),'') or prior.message is distinct from coalesce(trim(buyer_message),'') then raise exception 'Request already used' using errcode='22023'; end if;
    return prior.id;
  end if;
  -- Enforced at the database boundary, including direct API callers. A phone is never treated as verified.
  if (select count(*) from public.enquiries where project_id=p.id and source='public_buyer' and created_at>now()-interval '1 minute')>=10
    or (select count(*) from public.enquiries where project_id=p.id and source='public_buyer' and created_at>now()-interval '1 day')>=200
    or (select count(*) from public.enquiries where project_id=p.id and phone=buyer_phone and source='public_buyer' and created_at>now()-interval '1 day')>=3 then
    raise exception 'Please wait before another enquiry' using errcode='54000'; end if;
  insert into public.enquiries(organisation_id,project_id,revision_id,plot_id,publication_id,name,phone,email,message,source,request_key)
    values(p.organisation_id,p.id,b.revision_id,target_plot,b.id,trim(buyer_name),buyer_phone,coalesce(trim(buyer_email),''),coalesce(trim(buyer_message),''),'public_buyer',request_id) returning id into saved;
  return saved;
end;
$$;
revoke all on function public.submit_public_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid) from public,anon,authenticated;
grant execute on function public.submit_public_enquiry(uuid,uuid,uuid,text,text,text,text,boolean,uuid) to anon,authenticated;

create table public.project_enquiry_settings (
  project_id uuid primary key references public.projects(id), organisation_id uuid not null references public.organisations(id),
  notification_email text not null default '' check(length(notification_email)<=254 and (notification_email='' or notification_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  updated_at timestamptz not null default now()
);
create table public.enquiry_notifications (
  id uuid primary key default gen_random_uuid(), enquiry_id uuid not null unique references public.enquiries(id),
  project_id uuid not null references public.projects(id), organisation_id uuid not null references public.organisations(id),
  status text not null default 'queued' check(status in ('queued','sending','retry','accepted','needs_review')),
  attempts integer not null default 0, available_at timestamptz not null default now(), lease_id uuid, lease_until timestamptz,
  first_attempt_at timestamptz, payload jsonb, provider_id text, last_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.project_enquiry_settings enable row level security;
alter table public.enquiry_notifications enable row level security;
revoke all on public.project_enquiry_settings,public.enquiry_notifications from public,anon,authenticated;
grant select on public.project_enquiry_settings,public.enquiry_notifications to authenticated;
create policy enquiry_settings_read on public.project_enquiry_settings for select to authenticated using(private.can_manage_organisation(organisation_id));
create policy enquiry_notifications_read on public.enquiry_notifications for select to authenticated using(private.can_manage_organisation(organisation_id));
create function public.save_enquiry_settings(target_project uuid,recipient text) returns void language plpgsql security definer set search_path='' as $$
declare p public.projects;
begin
 select * into p from public.projects where id=target_project;
 if auth.uid() is null or p.id is null or not private.can_manage_organisation(p.organisation_id) then raise exception 'Settings access denied' using errcode='42501'; end if;
 insert into public.project_enquiry_settings(project_id,organisation_id,notification_email) values(p.id,p.organisation_id,trim(recipient))
 on conflict(project_id) do update set notification_email=excluded.notification_email,updated_at=clock_timestamp();
end;
$$;
create function private.queue_enquiry_notification() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.enquiry_notifications(enquiry_id,project_id,organisation_id) values(new.id,new.project_id,new.organisation_id);
 return new;
end;
$$;
create trigger enquiry_notification after insert on public.enquiries for each row execute function private.queue_enquiry_notification();
-- Queue old unsent leads too; no data is transmitted by this migration.
insert into public.enquiry_notifications(enquiry_id,project_id,organisation_id) select id,project_id,organisation_id from public.enquiries;
create function public.claim_enquiry_notifications(target_project uuid,sender text,app_origin text)
returns setof public.enquiry_notifications language plpgsql security definer set search_path='' as $$
declare job public.enquiry_notifications; recipient text; token uuid;
begin
 if not coalesce(((auth.uid() is not null and exists(select 1 from public.projects where id=target_project and private.can_manage_organisation(organisation_id)))
   or (current_setting('request.jwt.claim.role',true)='service_role')
   or (coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role'='service_role')),false) then raise exception 'Notification access denied' using errcode='42501'; end if;
 if sender is null or length(sender)>320 or app_origin !~ '^https?://[^/]+$' then raise exception 'Invalid sender configuration' using errcode='22023'; end if;
 for job in select * from public.enquiry_notifications where (target_project is null or project_id=target_project)
   and (status in ('queued','retry') or (status='sending' and lease_until<clock_timestamp())) and available_at<=clock_timestamp()
   order by created_at limit 10 for update skip locked loop
   -- Never blindly retry beyond the provider's 24-hour idempotency window.
   if job.attempts>=8 or job.first_attempt_at<clock_timestamp()-interval '23 hours' then
     update public.enquiry_notifications set status='needs_review',last_error='Delivery uncertain or retry limit reached',updated_at=clock_timestamp() where id=job.id;
     continue;
   end if;
   select notification_email into recipient from public.project_enquiry_settings where project_id=job.project_id;
   if coalesce(recipient,'')='' and job.payload is null then continue; end if;
   token:=gen_random_uuid();
   update public.enquiry_notifications set status='sending',attempts=attempts+1,lease_id=token,lease_until=clock_timestamp()+interval '2 minutes',
     first_attempt_at=coalesce(first_attempt_at,clock_timestamp()),updated_at=clock_timestamp(),
     payload=coalesce(payload,jsonb_build_object('from',sender,'to',jsonb_build_array(recipient),'subject','New property enquiry',
       'text','A new enquiry is saved in your private project dashboard. Sign in to view the buyer contact details: '||app_origin||'/dashboard/projects/'||job.project_id||'/enquiries'))
     where id=job.id returning * into job;
   return next job;
 end loop;
end;
$$;
create function public.finish_enquiry_notification(job_id uuid,claim_id uuid,provider_reference text,failure_code text)
returns void language plpgsql security definer set search_path='' as $$
declare job public.enquiry_notifications;
begin
 select * into job from public.enquiry_notifications where id=job_id for update;
 if job.id is null or job.lease_id is distinct from claim_id or job.status<>'sending' then raise exception 'Notification lease changed' using errcode='40001'; end if;
 if not coalesce(((auth.uid() is not null and private.can_manage_organisation(job.organisation_id))
   or current_setting('request.jwt.claim.role',true)='service_role'
   or coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'role'='service_role'),false) then raise exception 'Notification access denied' using errcode='42501'; end if;
 if (provider_reference is null)=(failure_code is null) or length(coalesce(provider_reference,''))>200 or coalesce(failure_code,'') not in ('','temporary','configuration','uncertain') then raise exception 'Invalid delivery result' using errcode='22023'; end if;
 update public.enquiry_notifications set status=case when provider_reference is not null then 'accepted' when failure_code='configuration' or attempts>=8 then 'needs_review' else 'retry' end,
   provider_id=provider_reference,last_error=failure_code,lease_id=null,lease_until=null,
   available_at=clock_timestamp()+make_interval(secs=>least(3600,30*(2^least(attempts,6))::integer)),updated_at=clock_timestamp() where id=job.id;
end;
$$;
revoke all on function public.save_enquiry_settings(uuid,text),public.claim_enquiry_notifications(uuid,text,text),public.finish_enquiry_notification(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.save_enquiry_settings(uuid,text) to authenticated;
grant execute on function public.claim_enquiry_notifications(uuid,text,text),public.finish_enquiry_notification(uuid,uuid,text,text) to authenticated,service_role;
commit;
