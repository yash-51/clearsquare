begin;

create table private.project_inventory_versions (
  project_id uuid primary key references public.projects(id) on delete cascade,
  version uuid not null
);

create function private.bump_project_inventory_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new is not distinct from old then return null; end if;
  insert into private.project_inventory_versions (project_id, version)
  select p.id, gen_random_uuid()
  from public.projects p
  where p.id = case when tg_op = 'DELETE' then old.project_id else new.project_id end
     or (tg_op = 'UPDATE' and p.id = old.project_id)
  order by p.id
  on conflict (project_id) do update set version = excluded.version;
  return null;
end;
$$;

create trigger plot_inventory_poll_version
after insert or update or delete on public.plot_inventory
for each row execute function private.bump_project_inventory_version();

create trigger plot_prices_poll_version
after insert or update or delete on public.plot_prices
for each row execute function private.bump_project_inventory_version();

create function public.poll_published_inventory(public_key uuid, edition_id uuid, known_version text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare current_version text;
begin
  select pub.id::text || ':' || coalesce(v.version::text, 'initial') || ':' ||
         (p.show_prices and coalesce((pub.snapshot->>'showPrices')::boolean, false))::text
  into current_version
  from public.projects p
  join public.project_publication_state s on s.project_id = p.id
  join public.project_publications pub on pub.id = s.publication_id
  left join private.project_inventory_versions v on v.project_id = p.id
  where p.public_id = public_key and pub.id = edition_id;

  if current_version is null then
    raise exception 'Publication unavailable. Reopen the buyer link.' using errcode = '42501';
  end if;
  if known_version = current_version then
    return jsonb_build_object('version', current_version, 'checked_at', statement_timestamp());
  end if;
  return public.published_inventory(public_key, edition_id)
      || jsonb_build_object('version', current_version);
end;
$$;

revoke all on function private.bump_project_inventory_version() from public, anon, authenticated;
revoke all on function public.poll_published_inventory(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.poll_published_inventory(uuid, uuid, text) to anon, authenticated;

create function public.poll_viewer_inventory(target_project uuid, target_revision uuid, known_version text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare current_version text;
begin
  select r.id::text || ':' || coalesce(v.version::text, 'initial') || ':' || p.show_prices::text
  into current_version
  from public.layout_revisions r
  join public.projects p on p.id = r.project_id
  left join private.project_inventory_versions v on v.project_id = r.project_id
  where r.id = target_revision and r.project_id = target_project and auth.uid() is not null
    and private.can_access_organisation(r.organisation_id)
    and (r.status = 'reviewed'
      or (r.status = 'ready_for_review' and private.can_manage_organisation(r.organisation_id)));

  if current_version is null then
    raise exception 'Preview access denied' using errcode = '42501';
  end if;
  if known_version = current_version then
    return jsonb_build_object('version', current_version, 'checked_at', statement_timestamp());
  end if;
  return public.viewer_inventory_snapshot(target_project, target_revision)
      || jsonb_build_object('version', current_version);
end;
$$;
revoke all on function public.poll_viewer_inventory(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.poll_viewer_inventory(uuid, uuid, text) to authenticated;

create index enquiry_notifications_project_status_idx
on public.enquiry_notifications (project_id, status);

create function public.project_notification_counts(target_project uuid)
returns table (status text, total bigint)
language sql stable security invoker set search_path = '' as $$
  select job.status, count(*)
  from public.enquiry_notifications job
  where job.project_id = target_project
  group by job.status;
$$;
revoke all on function public.project_notification_counts(uuid) from public, anon, authenticated;
grant execute on function public.project_notification_counts(uuid) to authenticated;

commit;
