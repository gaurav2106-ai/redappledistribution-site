-- Red Apple Distribution: "Where did you hear about us?" on retailer accounts. Safe to run again.
alter table public.profiles add column if not exists heard_from text;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  insert into public.profiles(id, email, name, shop, phone, whatsapp, state, requirements, payment_pref, address, heard_from, status)
  values (new.id, new.email, new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'shop', new.raw_user_meta_data->>'phone', new.raw_user_meta_data->>'whatsapp', new.raw_user_meta_data->>'state', new.raw_user_meta_data->>'requirements', new.raw_user_meta_data->>'payment_pref', new.raw_user_meta_data->>'address',
    case when new.raw_user_meta_data->>'heard_from' in ('instagram','facebook','tiktok','youtube','google','whatsapp','referral','agent','other') then new.raw_user_meta_data->>'heard_from' else null end,
    'pending');
  return new;
end $function$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
