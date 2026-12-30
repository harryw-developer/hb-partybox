-- The server runs as a Supabase Edge Function. Its secret lives in Vault (name: partybox_gateway) and only the service role can read it.
create or replace function public.partybox_secret() returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'partybox_gateway' $$;
revoke all on function public.partybox_secret() from public, anon, authenticated;
grant execute on function public.partybox_secret() to service_role;
