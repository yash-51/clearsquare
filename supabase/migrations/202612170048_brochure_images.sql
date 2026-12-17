begin;
do $$
declare file_format_constraint text;
begin
  select conname into strict file_format_constraint
  from pg_constraint
  where conrelid = 'public.project_files'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%kind%mime_type%application/octet-stream%';
  execute format('alter table public.project_files drop constraint %I', file_format_constraint);
end;
$$;

alter table public.project_files add constraint project_files_kind_mime_check check (
  (kind = 'photo' and mime_type in ('image/jpeg', 'image/png', 'image/webp')) or
  (kind = 'document' and mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')) or
  (kind = 'source' and mime_type in ('application/pdf', 'application/octet-stream', 'application/dxf'))
);

create function public.move_buyer_image(file_id uuid, target_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare f public.project_files;
begin
  select * into f from public.project_files where id = file_id for update;
  if not found or not private.can_manage_organisation(f.organisation_id) then
    raise exception 'File access denied' using errcode = '42501';
  end if;
  if target_kind is null or target_kind not in ('photo', 'document')
    or f.kind not in ('photo', 'document') or f.mime_type not in ('image/jpeg', 'image/png', 'image/webp')
    or f.archived_at is not null or f.upload_status <> 'ready' then
    raise exception 'Only active buyer images can move between sections' using errcode = '22023';
  end if;
  update public.project_files set kind = target_kind where id = file_id;
end;
$$;
revoke all on function public.move_buyer_image(uuid, text) from public, anon, authenticated;
grant execute on function public.move_buyer_image(uuid, text) to authenticated;
commit;
