begin;

create function public.delete_archived_project_file(file_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  f public.project_files;
begin
  -- Serialize with publication changes, then check the current file state.
  perform 1 from public.projects p
    join public.project_files pf on pf.project_id = p.id
    where pf.id = file_id for update of p;

  select * into f from public.project_files where id = file_id for update;
  if not found or auth.uid() is null or not private.can_manage_organisation(f.organisation_id) then
    raise exception 'File access denied' using errcode = '42501';
  end if;
  if f.archived_at is null then
    raise exception 'Archive the file before deleting it.' using errcode = '22023';
  end if;
  if exists (select 1 from public.layout_revisions where source_file_id = f.id) then
    raise exception 'This file is used by a layout revision.' using errcode = '23503';
  end if;
  if exists (
    select 1 from public.project_publication_state s
    join public.project_publications p on p.id = s.publication_id and p.project_id = s.project_id
    where s.project_id = f.project_id
      and p.snapshot->'data'->'assets' @> jsonb_build_array(jsonb_build_object('id', f.id))
  ) then
    raise exception 'Republish without this file before deleting it.' using errcode = '55000';
  end if;

  insert into public.deleted_project_files (object_path) values (private.file_path(f))
    on conflict (object_path) do nothing;
  delete from public.project_files where id = f.id;
  insert into private.access_events (actor_id, organisation_id, action, target_id)
    values (auth.uid(), f.organisation_id, 'file_deleted', f.id);
end;
$$;

revoke all on function public.delete_archived_project_file(uuid) from public, anon, authenticated;
grant execute on function public.delete_archived_project_file(uuid) to authenticated;

commit;
