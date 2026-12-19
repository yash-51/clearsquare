begin;

-- Change only the optimistic version conflict. Keep the installed asset validators
-- and any other SQLSTATEs intact.
do $migration$
declare
  definition text := pg_get_functiondef('public.save_layout_decoration(uuid,uuid,uuid,jsonb)'::regprocedure);
  old_conflict constant text := $old$raise exception 'The asset layout changed. Reload it before saving.' using errcode = '40001';$old$;
  new_conflict constant text := $new$raise exception 'The asset layout changed. Reload it before saving.' using errcode = 'PT409';$new$;
begin
  if strpos(definition, old_conflict) > 0 then
    execute replace(definition, old_conflict, new_conflict);
  elsif strpos(definition, new_conflict) = 0 then
    raise exception 'Unrecognized asset save conflict clause. Inspect the installed RPC before applying.';
  end if;
end;
$migration$;

commit;
