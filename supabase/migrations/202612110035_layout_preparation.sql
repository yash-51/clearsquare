begin;

create table public.layout_preparation_jobs (
  source_file_id uuid primary key references public.project_files(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','processing','ready','failed','imported')),
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease_until timestamptz,
  lease_token uuid,
  payload jsonb,
  measurements jsonb,
  message text not null default '',
  revision_id uuid
);
create index layout_preparation_queue_idx on public.layout_preparation_jobs (created_at)
  where status in ('queued','processing');
create index layout_preparation_project_idx on public.layout_preparation_jobs (project_id, created_at desc);
alter table public.layout_preparation_jobs enable row level security;
revoke all on public.layout_preparation_jobs from public, anon, authenticated;
grant select (source_file_id, project_id, status, created_at, message, revision_id)
  on public.layout_preparation_jobs to authenticated;
create policy layout_preparation_read on public.layout_preparation_jobs for select to authenticated
  using (exists (
    select 1 from public.project_files f where f.id = source_file_id
      and f.archived_at is null and private.can_manage_organisation(f.organisation_id)
  ));

create function private.enqueue_layout_preparation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'source' and new.upload_status = 'ready' and new.archived_at is null
    and new.original_name ~* '\.(pdf|dxf)$' then
    insert into public.layout_preparation_jobs (source_file_id, project_id)
      values (new.id, new.project_id) on conflict (source_file_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger enqueue_layout_preparation after update of upload_status on public.project_files
  for each row when (old.upload_status is distinct from new.upload_status)
  execute function private.enqueue_layout_preparation();
revoke all on function private.enqueue_layout_preparation() from public, anon, authenticated;

create function public.claim_layout_preparation()
returns table (source_file_id uuid, lease_token uuid, object_path text, original_name text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.layout_preparation_jobs j
    set status = 'failed', message = 'Preparation timed out. Reupload the source to try again.',
      lease_token = null, lease_until = null
    where j.status = 'processing' and j.lease_until < now() and j.attempts >= 3;
  return query
    with next_job as (
      select j.source_file_id from public.layout_preparation_jobs j
      join public.project_files f on f.id = j.source_file_id
      where f.archived_at is null and j.attempts < 3
        and (j.status = 'queued' or (j.status = 'processing' and j.lease_until < now()))
      order by j.created_at for update of j skip locked limit 1
    )
    update public.layout_preparation_jobs j
      set status = 'processing', lease_until = now() + interval '3 minutes',
        lease_token = gen_random_uuid(), attempts = j.attempts + 1
      from next_job n join public.project_files f on f.id = n.source_file_id
      where j.source_file_id = n.source_file_id
      returning j.source_file_id, j.lease_token, private.file_path(f), f.original_name;
end;
$$;

create function public.finish_layout_preparation(
  source_id uuid, lease uuid, draft jsonb, sizes jsonb, feedback text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(feedback) > 1200 or octet_length(draft::text) > 750000
    or octet_length(sizes::text) > 150000 then
    raise exception 'Preparation output exceeds limits' using errcode = '22023';
  end if;
  update public.layout_preparation_jobs j
    set status = case when draft is null then 'failed' else 'ready' end,
      payload = draft, measurements = sizes, message = coalesce(feedback, ''),
      lease_until = null, lease_token = null
    where j.source_file_id = source_id and j.status = 'processing'
      and j.lease_token = lease and j.lease_until > now();
end;
$$;

create function public.open_prepared_layout(target_project uuid, source_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  job public.layout_preparation_jobs;
  revision uuid;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform operator access required' using errcode = '42501';
  end if;
  perform 1 from public.projects p where p.id = target_project for update;
  select * into job from public.layout_preparation_jobs j
    where j.project_id = target_project and j.source_file_id = source_id for update;
  if job.status = 'imported' then return job.revision_id; end if;
  if job.status is distinct from 'ready' then
    raise exception 'Prepared draft is unavailable' using errcode = '22023';
  end if;
  -- Existing hand-prepared identities require an explicit reconciliation.
  if exists (
    select 1 from public.plots p where p.project_id = target_project
      and not exists (select 1 from jsonb_array_elements(job.payload->'plots') item
        where item->>'key' = p.external_key)
  ) then
    raise exception 'Existing plot identities need reconciliation' using errcode = 'P2001';
  end if;
  revision := public.import_layout(target_project, source_id, job.payload, source_id);
  update public.plot_geometries g
    set source_dimensions = job.measurements->>p.external_key
    from public.plots p
    where g.layout_revision_id = revision and g.plot_id = p.id
      and char_length(job.measurements->>p.external_key) between 1 and 240
      and job.measurements->>p.external_key !~ '[[:cntrl:]]';
  update public.layout_preparation_jobs j
    set status = 'imported', revision_id = revision, payload = null, measurements = null
    where j.source_file_id = source_id;
  return revision;
end;
$$;
revoke all on function public.claim_layout_preparation(),
  public.finish_layout_preparation(uuid,uuid,jsonb,jsonb,text),
  public.open_prepared_layout(uuid,uuid) from public, anon, authenticated;
grant execute on function public.claim_layout_preparation(),
  public.finish_layout_preparation(uuid,uuid,jsonb,jsonb,text) to service_role;
grant execute on function public.open_prepared_layout(uuid,uuid) to authenticated;
commit;
