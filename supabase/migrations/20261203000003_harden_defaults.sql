alter function public.glow(bigint) set search_path = '';
alter function public.light_visible_at(timestamptz) set search_path = '';
-- new functions start closed; each one the app needs is opened by name
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
