-- Order confirmation emails sent from Admin > Quotes. Run once in the Supabase SQL editor (safe to run again).
alter table public.quotes add column if not exists confirmed_at timestamptz, add column if not exists confirmed_by text;
alter table public.guest_quotes add column if not exists confirmed_at timestamptz, add column if not exists confirmed_by text;
grant select (confirmed_at, confirmed_by) on public.quotes to authenticated;
grant select (confirmed_at, confirmed_by) on public.guest_quotes to authenticated;
