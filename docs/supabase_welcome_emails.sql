-- Welcome emails sent from Admin > Accounts. Run once in the Supabase SQL editor (safe to run again).
alter table public.profiles add column if not exists welcomed_at timestamptz, add column if not exists welcomed_by text;
grant select (welcomed_at, welcomed_by) on public.profiles to authenticated;
