begin;
create table public.plot_prices (
  plot_id uuid primary key, organisation_id uuid not null, project_id uuid not null,
  foreign key(organisation_id,project_id,plot_id) references public.plots(organisation_id,project_id,id),
  amount_paise bigint check(amount_paise between 0 and 100000000000000),
  basis text not null check(basis in ('total','sq_ft','sq_yd','sq_m')),
  version integer not null check(version>0), updated_at timestamptz not null default now(),
  updated_by uuid not null references auth.users(id)
);
create table public.price_batches (
  id uuid primary key, project_id uuid not null references public.projects(id),
  organisation_id uuid not null references public.organisations(id), actor_id uuid not null references auth.users(id),
  payload jsonb not null, created_at timestamptz not null default now()
);
create table public.price_events (
  id uuid primary key default gen_random_uuid(), batch_id uuid not null references public.price_batches(id),
  plot_id uuid not null references public.plots(id), organisation_id uuid not null references public.organisations(id),
  before_price jsonb, after_price jsonb not null, created_at timestamptz not null default now()
);
alter table public.plot_prices enable row level security;
alter table public.price_batches enable row level security;
alter table public.price_events enable row level security;
revoke all on public.plot_prices,public.price_batches,public.price_events from public,anon,authenticated;
grant select on public.plot_prices,public.price_batches,public.price_events to authenticated;
create policy prices_read on public.plot_prices for select to authenticated using(private.can_access_organisation(organisation_id));
create policy price_batches_read on public.price_batches for select to authenticated using(private.can_manage_organisation(organisation_id));
create policy price_events_read on public.price_events for select to authenticated using(private.can_manage_organisation(organisation_id));
create function public.save_plot_prices(target_project uuid,changes jsonb,request_key uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare org uuid; item jsonb; p public.plots; old public.plot_prices; saved public.plot_prices;
  prior public.price_batches; amount numeric; basis_value text; expected integer; count_rows integer;
begin
  select organisation_id into org from public.projects where id=target_project;
  if auth.uid() is null or org is null or not private.can_manage_organisation(org) then
    raise exception 'Price editing requires developer access' using errcode='42501'; end if;
  if request_key is null or jsonb_typeof(changes) is distinct from 'array' then
    raise exception 'Invalid price batch' using errcode='22023'; end if;
  count_rows:=jsonb_array_length(changes);
  if count_rows<1 or count_rows>500 or count_rows<>(select count(distinct x->>'plot_id') from jsonb_array_elements(changes) x) then
    raise exception 'Provide 1 to 500 unique plots' using errcode='22023'; end if;
  -- Serialise batches for this project, including concurrent retries using the same UUID.
  perform 1 from public.projects where id=target_project for update;
  select * into prior from public.price_batches where id=request_key;
  if found then
    if prior.project_id<>target_project or prior.actor_id<>auth.uid() or prior.payload<>changes then
      raise exception 'Request key already used' using errcode='22023'; end if;
    return count_rows;
  end if;
  insert into public.price_batches(id,project_id,organisation_id,actor_id,payload)
    values(request_key,target_project,org,auth.uid(),changes);
  for item in select x from jsonb_array_elements(changes) x order by x->>'plot_id' loop
    select * into p from public.plots where id=(item->>'plot_id')::uuid and project_id=target_project for update;
    if not found or p.retired_at is not null then raise exception 'Unknown or retired plot' using errcode='22023'; end if;
    if not exists(select 1 from public.plot_geometries g join public.layout_revisions r on r.id=g.layout_revision_id
      where g.plot_id=p.id and r.status in ('ready_for_review','reviewed')) then
      raise exception 'A validated layout is required' using errcode='22023'; end if;
    amount:=(item->>'amount_paise')::numeric; basis_value:=item->>'basis'; expected:=(item->>'version')::integer;
    if (amount is not null and (amount<0 or amount>100000000000000 or amount<>trunc(amount)))
      or basis_value is null or basis_value not in ('total','sq_ft','sq_yd','sq_m') or expected is null or expected<0 then
      raise exception 'Invalid price or unit' using errcode='22023'; end if;
    select * into old from public.plot_prices where plot_id=p.id;
    if coalesce(old.version,0)<>expected then raise exception 'Price changed. Reload before saving.' using errcode='40001'; end if;
    insert into public.plot_prices(plot_id,organisation_id,project_id,amount_paise,basis,version,updated_by)
      values(p.id,org,target_project,amount,basis_value,expected+1,auth.uid())
      on conflict(plot_id) do update set amount_paise=excluded.amount_paise,basis=excluded.basis,
        version=excluded.version,updated_at=clock_timestamp(),updated_by=excluded.updated_by returning * into saved;
    insert into public.price_events(batch_id,plot_id,organisation_id,before_price,after_price)
      values(request_key,p.id,org,case when old.plot_id is null then null else to_jsonb(old) end,to_jsonb(saved));
  end loop;
  return count_rows;
end;
$$;
revoke all on function public.save_plot_prices(uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_plot_prices(uuid,jsonb,uuid) to authenticated;
commit;
