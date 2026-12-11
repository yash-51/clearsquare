-- Run once as the database owner after creating YOUR Auth user in the dashboard.
-- Replace the UUID below with the created user's ID. This never creates a password.
-- Ordinary app accounts cannot execute this assignment through the Data API.
begin;
insert into public.platform_admins(user_id, created_by)
select id, id from auth.users
where id = '00000000-0000-0000-0000-000000000000'::uuid
  and email_confirmed_at is not null
on conflict (user_id) do nothing;
commit;
