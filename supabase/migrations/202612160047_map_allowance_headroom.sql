begin;

-- Keep counters and any higher operator-configured limits in place.
update private.map_preview_budget
set tiles_limit = greatest(tiles_limit, 15000),
    minute_limit = greatest(minute_limit, 900)
where singleton;

commit;
