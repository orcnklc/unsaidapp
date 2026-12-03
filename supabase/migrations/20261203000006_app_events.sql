-- Isimsiz kullanım sayaçları: only an event name, when, app version and platform. Never what anyone
-- wrote, never where they are. Hard caps keep it a tiny corner of the free database, whatever happens.
create table public.app_events (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users on delete cascade,
  name       text not null check (name ~ '^[a-z_]{1,40}$'),
  at         timestamptz not null default now(),
  version    text check (length(version) <= 20),
  platform   text check (length(platform) <= 10)
);
create index on public.app_events (at);
create index on public.app_events (user_id, at);
alter table public.app_events enable row level security;
-- no policies: nobody reads or writes this table directly

create or replace function public.log_events(p_names text[], p_ats timestamptz[], p_version text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mine int; today int; total bigint; room int;
begin
  if me is null or p_names is null then return; end if;
  -- 1. per person: at most 300 a day
  select count(*) into mine from app_events where user_id = me and at > now() - interval '1 day';
  -- 2. everyone together: at most 50,000 a day
  select count(*) into today from app_events where at > now() - interval '1 day';
  -- 3. the whole table: at most 300,000 rows (about 30 MB)
  select count(*) into total from app_events;
  room := least(300 - mine, 50000 - today, 300000 - total, 100, coalesce(array_length(p_names, 1), 0));
  if room <= 0 then return; end if;
  insert into app_events (user_id, name, at, version, platform)
  select me, n, least(greatest(coalesce(a, now()), now() - interval '2 days'), now()), left(p_version, 20), left(p_platform, 10)
  from unnest(p_names[1:room], p_ats[1:room]) as x(n, a)
  where n ~ '^[a-z_]{1,40}$';
end $$;
revoke all on function public.log_events(text[], timestamptz[], text, text) from public, anon, authenticated;
grant execute on function public.log_events(text[], timestamptz[], text, text) to authenticated;

-- 4. every night: events older than 90 days go
select cron.schedule('app-events-trim', '17 3 * * *', $$delete from public.app_events where at < now() - interval '90 days'$$);
