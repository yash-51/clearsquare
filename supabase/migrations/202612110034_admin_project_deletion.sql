begin;

-- Storage bytes are removed through the Storage API after the database commits.
create table public.deleted_project_files (
  object_path text primary key,
  queued_at timestamptz not null default now()
);
create index deleted_project_files_queue_idx
  on public.deleted_project_files (queued_at, object_path);
alter table public.deleted_project_files enable row level security;
revoke all on public.deleted_project_files from public, anon, authenticated;
grant select, delete on public.deleted_project_files to service_role;

create function public.delete_project(target_project uuid, confirmed_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  project_row public.projects;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;

  select * into project_row from public.projects where id = target_project for update;
  if not found or confirmed_name is distinct from project_row.name then
    raise exception 'Project missing or name changed' using errcode = '22023';
  end if;

  insert into public.deleted_project_files (object_path)
    select private.file_path(f) from public.project_files f where f.project_id = target_project;

  delete from public.enquiry_notifications where project_id = target_project;
  delete from public.enquiry_events where enquiry_id in (
    select id from public.enquiries where project_id = target_project
  );
  delete from public.enquiries where project_id = target_project;
  delete from public.project_enquiry_settings where project_id = target_project;
  delete from public.project_publication_state where project_id = target_project;
  delete from public.project_publications where project_id = target_project;
  delete from public.layout_alignment_drafts where project_id = target_project;
  delete from public.price_events where batch_id in (
    select id from public.price_batches where project_id = target_project
  );
  delete from public.price_batches where project_id = target_project;
  delete from public.plot_prices where project_id = target_project;
  delete from public.inventory_events where project_id = target_project;
  delete from public.plot_inventory where project_id = target_project;
  delete from public.plot_geometries where project_id = target_project;
  delete from public.plots where project_id = target_project;
  delete from public.layout_revisions where project_id = target_project;
  delete from public.project_files where project_id = target_project;
  delete from public.amenities where project_id = target_project;
  delete from public.nearby_places where project_id = target_project;
  delete from public.projects where id = target_project;

  insert into private.access_events (actor_id, organisation_id, action, target_id)
    values (auth.uid(), project_row.organisation_id, 'project_deleted', target_project);
  return project_row.public_id;
end;
$$;

revoke all on function public.delete_project(uuid, text) from public, anon, authenticated;
grant execute on function public.delete_project(uuid, text) to authenticated;

commit;
