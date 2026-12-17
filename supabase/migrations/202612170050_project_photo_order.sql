begin;

create function public.move_project_photo(target_project uuid, file_id uuid, direction integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  project_org uuid;
  photo_ids uuid[];
  position integer;
  destination integer;
begin
  select organisation_id into project_org from public.projects where id = target_project for update;
  if not found or auth.uid() is null or not private.can_manage_organisation(project_org) then
    raise exception 'Project access denied' using errcode = '42501';
  end if;
  if direction is null or direction not in (-1, 1) then
    raise exception 'Invalid move' using errcode = '22023';
  end if;

  select array_agg(id order by sort_order, id) into photo_ids
    from public.project_files
    where project_id = target_project and kind = 'photo'
      and archived_at is null and upload_status = 'ready';
  position := array_position(photo_ids, file_id);
  if position is null or cardinality(photo_ids) > 10001 then
    raise exception 'Photo order is unavailable' using errcode = '22023';
  end if;
  destination := position + direction;
  if destination < 1 or destination > cardinality(photo_ids) then return; end if;

  photo_ids[position] := photo_ids[destination];
  photo_ids[destination] := file_id;
  update public.project_files f
    set sort_order = (ordered.ordinality - 1)::integer
    from unnest(photo_ids) with ordinality as ordered(id, ordinality)
    where f.id = ordered.id and f.project_id = target_project
      and f.kind = 'photo' and f.archived_at is null and f.upload_status = 'ready'
      and f.sort_order <> (ordered.ordinality - 1)::integer;
end;
$$;
revoke all on function public.move_project_photo(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.move_project_photo(uuid, uuid, integer) to authenticated;

commit;
