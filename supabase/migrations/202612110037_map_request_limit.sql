begin;

alter table private.map_preview_budget alter column minute_limit set default 600;
update private.map_preview_budget set minute_limit = 600 where singleton;

commit;
