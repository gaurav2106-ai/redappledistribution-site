-- Run once in the Supabase SQL editor (project qdqioorsppkinjjyvata). Safe to run again.
-- Lets staff attach an invoice to a guest quote. The existing admin-only update policy on guest_quotes still applies,
-- so only staff can change the payload column.
grant update (payload) on public.guest_quotes to authenticated;

-- Check: should list replied_at, replied_by and payload.
select column_name from information_schema.column_privileges
where table_schema = 'public' and table_name = 'guest_quotes' and grantee = 'authenticated' and privilege_type = 'UPDATE' order by column_name;
