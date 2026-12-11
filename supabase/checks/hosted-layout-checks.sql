-- Run on hosted development AFTER migrations 004/005. Uses real PostGIS; creates no persistent test data.
begin;
do $$
declare base jsonb; p jsonb; other jsonb; report jsonb; rejected boolean;
begin
  p:='{"key":"plot-1","label":"1","kind":"plot","source_area":900,"area_unit":"sq_ft","aliases":[],"note":"","ring":[[0,0],[1,0],[1,1],[0,1],[0,0]]}';
  base:=jsonb_build_object('format','apexplot-layout-v1','coordinates','local','unit','metres','y_axis','up','title','Validation fixture','notes','','plots',jsonb_build_array(p),'features','[]'::jsonb);
  report:=private.validate_layout(base);
  if jsonb_array_length(report->'errors')<>0 then raise exception 'Valid polygon failed'; end if;
  other:=jsonb_set(p,'{ring}','[[0,0],[1,1],[0,1],[1,0],[0,0]]');
  report:=private.validate_layout(jsonb_set(base,'{plots}',jsonb_build_array(other)));
  if jsonb_array_length(report->'errors')=0 then raise exception 'Self intersection escaped validation'; end if;
  other:=p||'{"key":"plot-2","label":"2","ring":[[1,0],[2,0],[2,1],[1,1],[1,0]]}'::jsonb;
  report:=private.validate_layout(jsonb_set(base,'{plots}',jsonb_build_array(p,other)));
  if jsonb_array_length(report->'errors')<>0 then raise exception 'Touching edges falsely flagged'; end if;
  other:=p||'{"key":"plot-2","label":"2"}'::jsonb;
  report:=private.validate_layout(jsonb_set(base,'{plots}',jsonb_build_array(p,other)));
  if jsonb_array_length(report->'errors')=0 then raise exception 'Identical overlapping plots escaped validation'; end if;
  report:=private.validate_layout(jsonb_set(base,'{features}',jsonb_build_array(jsonb_build_object('key','road-1','kind','road','label','Road','ring',p->'ring'))));
  if jsonb_array_length(report->'errors')=0 then raise exception 'Plot/road overlap escaped validation'; end if;
  report:=private.validate_layout(jsonb_set(base,'{features}','[{"key":"boundary","kind":"boundary","label":"Boundary","ring":[[0,0],[0.5,0],[0.5,0.5],[0,0.5],[0,0]]}]'));
  if jsonb_array_length(report->'errors')=0 then raise exception 'Plot outside boundary escaped validation'; end if;
  rejected:=false;
  begin perform private.validate_layout(jsonb_set(base,'{plots}',jsonb_build_array(p,p))); exception when invalid_parameter_value then rejected:=true; end;
  if not rejected then raise exception 'Duplicate keys/labels accepted'; end if;
  rejected:=false;
  begin perform private.validate_layout(jsonb_set(base,'{plots,0,ring}','[[0,0],[1,0],[1,1],[0,1]]')); exception when invalid_parameter_value then rejected:=true; end;
  if not rejected then raise exception 'Open ring accepted'; end if;
  rejected:=false;
  begin perform private.validate_layout(jsonb_set(base,'{coordinates}','"wgs84"')); exception when invalid_parameter_value then rejected:=true; end;
  if not rejected then raise exception 'Geographic coordinates accepted as local'; end if;
end;
$$;
rollback;
select '9 hosted PostGIS validation checks passed; no test data persisted' as result;
