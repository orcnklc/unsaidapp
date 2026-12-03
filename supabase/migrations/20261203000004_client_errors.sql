-- Crash reports from the app (no Unsaid text, no personal data: the message, where, and the app version).
create table public.client_errors (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users on delete set null,
  message    text not null check (length(message) <= 2000),
  stack      text check (length(stack) <= 8000),
  fatal      boolean not null default false,
  version    text check (length(version) <= 40),
  platform   text check (length(platform) <= 20),
  created_at timestamptz not null default now()
);
alter table public.client_errors enable row level security;

create or replace function public.log_error(p_message text, p_stack text, p_fatal boolean, p_version text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- at most 20 a day per person, so a crash loop cannot fill the free database
  if (select count(*) from client_errors where user_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then return; end if;
  insert into client_errors (user_id, message, stack, fatal, version, platform)
  values (auth.uid(), left(p_message, 2000), left(p_stack, 8000), p_fatal, left(p_version, 40), left(p_platform, 20));
  -- keep only the last 30 days
  delete from client_errors where created_at < now() - interval '30 days';
end $$;
revoke all on function public.log_error(text, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.log_error(text, text, boolean, text, text) to authenticated;
