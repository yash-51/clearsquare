begin;
-- Inventory belongs to the stable plot identity, independently of layout revisions.
create table public.plot_inventory (
  plot_id uuid primary key, organisation_id uuid not null, project_id uuid not null,
  foreign key(organisation_id,project_id,plot_id) references public.plots(organisation_id,project_id,id),
  status text not null check(status in ('unknown','available','hold','sold')),
  version integer not null check(version>0),
  updated_at timestamptz not null default now(), updated_by uuid not null references auth.users(id)
);
create index plot_inventory_project_idx on public.plot_inventory(project_id);
create table public.inventory_events (
  id uuid primary key default gen_random_uuid(), plot_id uuid not null,
  organisation_id uuid not null, project_id uuid not null,
  foreign key(organisation_id,project_id,plot_id) references public.plots(organisation_id,project_id,id),
  before_status text not null check(before_status in ('unknown','available','hold','sold')),
  after_status text not null check(after_status in ('unknown','available','hold','sold')),
  from_version integer not null check(from_version>=0), version integer not null check(version=from_version+1),
  request_key uuid not null, actor_id uuid not null references auth.users(id), created_at timestamptz not null default now(),
  unique(plot_id,request_key), unique(plot_id,version)
);
create index inventory_events_project_idx on public.inventory_events(project_id,created_at desc);
alter table public.plot_inventory enable row level security;
alter table public.inventory_events enable row level security;
revoke all on public.plot_inventory,public.inventory_events from public,anon,authenticated;
grant select on public.plot_inventory,public.inventory_events to authenticated;
create policy inventory_read on public.plot_inventory for select to authenticated
  using(private.can_access_organisation(organisation_id));
create policy inventory_history_read on public.inventory_events for select to authenticated
  using(private.can_access_organisation(organisation_id));

create function public.save_plot_availability(target_plot uuid,new_status text,expected_version integer,request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.plots; current_inventory public.plot_inventory; previous_event public.inventory_events;
  old_status text; old_version integer;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if new_status is null or new_status not in ('unknown','available','hold','sold')
    or expected_version is null or expected_version<0 or request_key is null then
    raise exception 'Invalid inventory update' using errcode='22023';
  end if;
  -- Lock the identity even on the first save, when an inventory row does not exist yet.
  select * into p from public.plots where id=target_plot for update;
  if not found or not private.can_access_organisation(p.organisation_id) then
    raise exception 'Plot access denied' using errcode='42501';
  end if;
  if p.retired_at is not null then raise exception 'This plot is retired' using errcode='22023'; end if;
  if not exists(select 1 from public.plot_geometries g join public.layout_revisions r on r.id=g.layout_revision_id
    where g.plot_id=p.id and ((r.status='reviewed') or
      (r.status='ready_for_review' and private.can_manage_organisation(p.organisation_id)))) then
    raise exception 'A reviewed layout is required for sales updates' using errcode='42501';
  end if;
  select * into current_inventory from public.plot_inventory where plot_id=p.id;
  select * into previous_event from public.inventory_events e where e.plot_id=p.id and e.request_key=save_plot_availability.request_key;
  if found then
    if previous_event.actor_id<>auth.uid() or previous_event.after_status<>new_status or previous_event.from_version<>expected_version then
      raise exception 'This request was already used for another change' using errcode='22023';
    end if;
    return to_jsonb(current_inventory);
  end if;
  old_version:=coalesce(current_inventory.version,0); old_status:=coalesce(current_inventory.status,'unknown');
  if old_version<>expected_version then
    raise exception 'Availability changed. Reload before saving.' using errcode='40001';
  end if;
  insert into public.plot_inventory(plot_id,organisation_id,project_id,status,version,updated_by)
    values(p.id,p.organisation_id,p.project_id,new_status,old_version+1,auth.uid())
    on conflict(plot_id) do update set status=excluded.status,version=excluded.version,updated_by=excluded.updated_by,updated_at=clock_timestamp()
    returning * into current_inventory;
  insert into public.inventory_events(plot_id,organisation_id,project_id,before_status,after_status,from_version,version,request_key,actor_id)
    values(p.id,p.organisation_id,p.project_id,old_status,new_status,old_version,current_inventory.version,request_key,auth.uid());
  return to_jsonb(current_inventory);
end;
$$;
revoke all on function public.save_plot_availability(uuid,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.save_plot_availability(uuid,text,integer,uuid) to authenticated;
commit;
