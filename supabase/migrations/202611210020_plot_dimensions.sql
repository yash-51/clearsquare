begin;

alter table public.plot_geometries add column source_dimensions text not null default ''
  check (char_length(source_dimensions) <= 240 and source_dimensions !~ '[[:cntrl:]]');

create function public.save_plot_dimensions(
  target_project uuid, target_revision uuid, target_plot uuid,
  expected_dimensions text, dimensions text
) returns void language plpgsql security definer set search_path='' as $$
declare
  project_org uuid;
  current_dimensions text;
  next_dimensions text := btrim(dimensions);
begin
  -- Serialize with publication, which locks the same project before taking its snapshot.
  select p.organisation_id into project_org from public.projects p
    where p.id=target_project and auth.uid() is not null
      and private.can_manage_organisation(p.organisation_id) for update;
  if not found then raise exception 'Project manager access required' using errcode='42501'; end if;

  if next_dimensions is null or char_length(next_dimensions)>240 or next_dimensions ~ '[[:cntrl:]]' then
    raise exception 'Invalid measurements' using errcode='22023';
  end if;

  select g.source_dimensions into current_dimensions from public.plot_geometries g
    where g.project_id=target_project and g.layout_revision_id=target_revision and g.plot_id=target_plot;
  if not found then raise exception 'Plot is unavailable in this revision' using errcode='22023'; end if;
  if current_dimensions=next_dimensions then return; end if;
  if current_dimensions is distinct from expected_dimensions then
    raise exception 'Measurements changed. Reload this revision.' using errcode='40001';
  end if;

  update public.plot_geometries set source_dimensions=next_dimensions
    where project_id=target_project and layout_revision_id=target_revision and plot_id=target_plot;
  insert into private.access_events(actor_id,organisation_id,action,target_id)
    values(auth.uid(),project_org,'plot_dimensions_saved',target_plot);
end;
$$;

revoke all on function public.save_plot_dimensions(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.save_plot_dimensions(uuid,uuid,uuid,text,text) to authenticated;

-- Copy measurement metadata only when a new edition is inserted. Historical editions
-- continue to show the snapshot originally published, including editions without dimensions.
create function private.snapshot_plot_dimensions() returns trigger language plpgsql set search_path='' as $$
begin
  new.snapshot := jsonb_set(new.snapshot, '{data,plots}', (
    select coalesce(jsonb_agg(
      case when coalesce(g.source_dimensions,'')='' then plot.value
        else plot.value || jsonb_build_object('sourceDimensions',g.source_dimensions) end
      order by plot.ordinality), '[]'::jsonb)
    from jsonb_array_elements(new.snapshot#>'{data,plots}') with ordinality as plot(value,ordinality)
    left join public.plot_geometries g on g.project_id=new.project_id
      and g.layout_revision_id=new.revision_id and g.plot_id=(plot.value->>'id')::uuid
  ), false);
  return new;
end;
$$;

revoke all on function private.snapshot_plot_dimensions() from public,anon,authenticated;
create trigger snapshot_plot_dimensions before insert on public.project_publications
  for each row execute function private.snapshot_plot_dimensions();

-- Draft measurements transcribed from the printed Crystal City Phase III plan.
-- Pin this backfill to the reviewed source revision and exact plot labels.
with measurements(label, dimensions) as (
  values
    ('101–105', 'Top 151′ · Right 66′1″ · Bottom 152′4″ · Left 66′6″'),
    ('106', 'Top 46′10″ · Right 65′11″ · Bottom 45′9″ · Left 66′1″'),
    ('107', 'Top 37′9″ · Right 63′7″ · Bottom 37′2″ · Left 63′1″'),
    ('108', 'Top 38′1″ · Right 23′9″ · Bottom 37′9″ · Left 23′9″'),
    ('109', 'Top 38′5″ · Right 23′6″ · Bottom 38′1″ · Left 23′6″'),
    ('110', 'Top 38′ · Right 23′7″ · Bottom 38′5″ · Left 23′6″'),
    ('111', 'Top 37′5″ · Right 23′10″ · Bottom 38′ · Left 23′10″'),
    ('112', 'Top 36′10″ · Right 24′3″ · Bottom 37′5″ · Left 24′3″'),
    ('112A', 'Top 20′9″ · Right 26′11″ · Bottom 20′8″ · Left 26′8″'),
    ('113', 'Top 36′ · Right 25′ · Bottom 36′ · Left 24′8″'),
    ('119', 'Top 36′ · Right 58′4″ · Bottom 36′ · Left 57′11″'),
    ('120', 'Top 36′ · Right 57′11″ · Bottom 36′ · Left 57′6″'),
    ('126', 'Top 36′ · Right 24′8″ · Bottom 36′ · Left 24′4″'),
    ('127', 'Top 36′ · Right 24′2″ · Bottom 36′ · Left 23′10″'),
    ('133', 'Top 36′ · Right 57′4″ · Bottom 36′ · Left 56′11″'),
    ('134', 'Top 47′11″ · Right 70′8″ · Bottom 52′2″ · Left 70′2″'),
    ('135', 'Top 45′4″ · Right 38′9″ · Bottom 47′11″ · Left 38′11″'),
    ('136', 'Top 43′4″ · Right 30′7″ · Bottom 45′4″ · Left 30′7″'),
    ('137', 'Top 41′4″ · Right 31′11″ · Bottom 43′4″ · Left 32′'),
    ('138', 'Top 39′3″ · Right 33′11″ · Bottom 41′4″ · Left 33′7″')
  union all
  select label, '36 ft × 25 ft'
    from unnest(array['114','115','116','117','118','121','122','123','124','125','128','129','130','131','132']) as label
)
update public.plot_geometries g set source_dimensions=m.dimensions
  from measurements m
  where g.project_id='8b331a75-e4ec-4758-bd6e-1425d68d8341'
    and g.layout_revision_id='e9fcb6a5-c761-448c-ba52-117679edb5ba'
    and g.label=m.label and g.source_dimensions='';

commit;
