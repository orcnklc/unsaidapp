-- Unsaid server, first version. Built to stay inside Supabase's Free plan:
-- only small rows live here (encrypted text, counters); photos, voice and drawings stay on the phone.
--
-- Privacy rules this file enforces:
--  * Backups and sendings are end-to-end encrypted on the phone. The server stores ciphertext it cannot read.
--  * Sky posts are public by nature, so they are stored as text, but nobody can ever read who wrote one:
--    the author column is never selectable by other people; clients only read through the functions below.
--  * Near ("Yakınımdakiler") keeps only a coarse cell (city-sized), never a position.

create extension if not exists pgcrypto;

-- ───────────────────────── Backup (encrypted) ─────────────────────────
create table public.vault_items (
  user_id    uuid not null references auth.users on delete cascade,
  id         text not null,                       -- the Unsaid's id on the phone
  ciphertext text not null check (length(ciphertext) <= 200000),
  updated_at bigint not null,                     -- the phone's updatedAt, for "newest wins"
  deleted    boolean not null default false,
  primary key (user_id, id)
);
alter table public.vault_items enable row level security;
create policy "own backup" on public.vault_items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- the wrapped key and app settings (also encrypted)
create table public.vault_meta (
  user_id     uuid primary key references auth.users on delete cascade,
  wrapped_key text not null,
  app_state   text,
  updated_at  timestamptz not null default now()
);
alter table public.vault_meta enable row level security;
create policy "own meta" on public.vault_meta for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────────────────────── Birine gönder ─────────────────────────
-- The decryption key travels only inside the link (after #), so the server never has it.
create table public.shares (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null references auth.users on delete cascade,
  ciphertext  text not null check (length(ciphertext) <= 200000),
  deliver_at  timestamptz not null,
  open_at     timestamptz not null check (open_at >= deliver_at),
  expires_at  timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.shares enable row level security;
create policy "owner reads own" on public.shares for select to authenticated using (owner = auth.uid());
create policy "owner creates" on public.shares for insert to authenticated with check (owner = auth.uid());
create policy "owner revokes" on public.shares for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- What the recipient's page may ask: only by id, only once it may be opened, never who sent it.
create or replace function public.open_share(share_id uuid)
returns table (state text, open_at timestamptz, ciphertext text)
language sql stable security definer set search_path = public as $$
  select case
           when s.revoked_at is not null then 'revoked'
           when s.expires_at is not null and s.expires_at < now() then 'expired'
           when s.deliver_at > now() then 'missing'
           when s.open_at > now() then 'waiting'
           else 'open' end,
         case when s.revoked_at is null and s.deliver_at <= now() then s.open_at end,
         case when s.revoked_at is null and s.deliver_at <= now() and s.open_at <= now()
                   and (s.expires_at is null or s.expires_at >= now()) then s.ciphertext end
  from public.shares s where s.id = share_id;
$$;
grant execute on function public.open_share(uuid) to anon, authenticated;

-- ───────────────────────── Gökyüzü ─────────────────────────
create table public.sky_posts (
  id           uuid primary key default gen_random_uuid(),
  author       uuid not null references auth.users on delete cascade,
  local_id     text not null,                    -- the author's Unsaid id, so the phone can match it
  text         text not null check (length(btrim(text)) between 1 and 2000),
  theme        text not null check (theme in ('aile','ozlem','degisim','umut','gurur','sevgi')),
  cell         text check (cell ~ '^[0-9a-z]{4}$'),   -- geohash-4 (~city size) only when the author allowed near
  status       text not null default 'pending' check (status in ('pending','published','rejected','withdrawn','hidden')),
  created_at   timestamptz not null default now(),
  published_at timestamptz
);
create index on public.sky_posts (status, theme, published_at desc);
create index on public.sky_posts (status, cell);
create unique index one_live_post_per_unsaid on public.sky_posts (author, local_id) where status in ('pending','published');
alter table public.sky_posts enable row level security;
-- No select policy on purpose: nobody reads this table directly. Authors see their own via my_posts().

create table public.sky_lights (
  post_id    uuid not null references public.sky_posts on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  kind       text not null check (kind in ('anliyorum','yalniz','yasadim','hafif','gurur')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.sky_lights enable row level security;
create policy "own lights" on public.sky_lights for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- "Bende de": a short note that reaches the author (never who sent it)
create table public.sky_echoes (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.sky_posts on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  text       text not null check (length(btrim(text)) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);
alter table public.sky_echoes enable row level security;
create policy "own echoes" on public.sky_echoes for select to authenticated using (user_id = auth.uid());

create table public.sky_reports (
  post_id    uuid not null references public.sky_posts on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  reason     text not null check (reason in ('zarar','taciz','kisisel','spam','diger')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.sky_reports enable row level security;

-- "Bu kişiyi bir daha gösterme": stored against the hidden author, readable by no one
create table public.sky_blocks (
  user_id    uuid not null references auth.users on delete cascade,
  blocked    uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked)
);
alter table public.sky_blocks enable row level security;

create table public.sky_hidden (
  user_id uuid not null references auth.users on delete cascade,
  post_id uuid not null references public.sky_posts on delete cascade,
  primary key (user_id, post_id)
);
alter table public.sky_hidden enable row level security;
create policy "own hidden" on public.sky_hidden for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Lights reach the author together, at the next full hour after they were given (as in the app).
create or replace function public.light_visible_at(t timestamptz) returns timestamptz
language sql immutable as $$ select date_trunc('hour', t) + interval '1 hour' $$;

-- brightness others see: 0–3, from how many lights it has
create or replace function public.glow(n bigint) returns int
language sql immutable as $$ select case when n >= 12 then 3 when n >= 4 then 2 when n >= 1 then 1 else 0 end $$;

-- ── what a client may do ──

-- Publish: the app has already redacted on the phone; the server checks again and refuses links, e-mails,
-- phone numbers and handles. Up to 5 a day per person.
create or replace function public.sky_publish(p_local_id text, p_text text, p_theme text, p_cell text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); new_id uuid; t text := btrim(p_text);
begin
  if me is null then raise exception 'not signed in'; end if;
  if t ~* '[\w.+-]+@[\w-]+\.[\w.]+' or t ~* '(https?://|www\.)' or t ~ '@\w{2,}' or t ~ '(\+?\d[\d \-()]{8,}\d)' then
    raise exception 'personal info';
  end if;
  if (select count(*) from sky_posts where author = me and created_at > now() - interval '1 day') >= 5 then
    raise exception 'daily limit';
  end if;
  insert into sky_posts (author, local_id, text, theme, cell)
  values (me, p_local_id, t, p_theme, p_cell) returning id into new_id;
  return new_id;
end $$;

create or replace function public.sky_withdraw(p_post uuid) returns void
language sql security definer set search_path = public as $$
  update sky_posts set status = 'withdrawn' where id = p_post and author = auth.uid() and status in ('pending','published');
$$;

-- The author's own posts, with the lights and notes that have "arrived" so far. Never who.
create or replace function public.my_posts()
returns table (id uuid, local_id text, status text, published_at timestamptz,
               lights jsonb, echoes jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.local_id, p.status, p.published_at,
    coalesce((select jsonb_object_agg(kind, n) from (
       select l.kind, count(*) n from sky_lights l
       where l.post_id = p.id and light_visible_at(l.created_at) <= now() group by l.kind) k), '{}'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('text', e.text, 'at', e.created_at) order by e.created_at)
       from sky_echoes e where e.post_id = p.id and e.created_at <= now() - interval '5 minutes'), '[]'::jsonb)
  from sky_posts p where p.author = auth.uid();
$$;

-- Stars to show: published, not mine, not hidden or reported by me, not from someone I blocked.
-- p_theme = 'yeni' for the newest, a theme key, or 'yakin' with p_cell.
create or replace function public.sky_feed(p_theme text, p_cell text default null, p_limit int default 14, p_exclude uuid[] default '{}')
returns table (id uuid, text text, theme text, published_at timestamptz, glow int, mine_light text)
language sql stable security definer set search_path = public as $$
  select p.id, p.text, p.theme, p.published_at,
         glow((select count(*) from sky_lights l where l.post_id = p.id)),
         (select l.kind from sky_lights l where l.post_id = p.id and l.user_id = auth.uid())
  from sky_posts p
  where p.status = 'published'
    and p.author <> auth.uid()
    and not (p.id = any(p_exclude))
    and (p_theme = 'yeni' or (p_theme = 'yakin' and p.cell is not null and p.cell = p_cell) or p.theme = p_theme)
    and not exists (select 1 from sky_hidden h where h.user_id = auth.uid() and h.post_id = p.id)
    and not exists (select 1 from sky_reports r where r.user_id = auth.uid() and r.post_id = p.id)
    and not exists (select 1 from sky_blocks b where b.user_id = auth.uid() and b.blocked = p.author)
  order by case when p_theme = 'yeni' then p.published_at end desc nulls last, random()
  limit least(greatest(p_limit, 1), 30);
$$;

create or replace function public.sky_light(p_post uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from sky_posts where id = p_post and status = 'published' and author <> auth.uid()) then
    raise exception 'not available';
  end if;
  insert into sky_lights (post_id, user_id, kind) values (p_post, auth.uid(), p_kind)
  on conflict (post_id, user_id) do update set kind = excluded.kind;
end $$;

create or replace function public.sky_unlight(p_post uuid) returns void
language sql security definer set search_path = public as $$
  delete from sky_lights where post_id = p_post and user_id = auth.uid();
$$;

create or replace function public.sky_echo(p_post uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare t text := btrim(p_text);
begin
  if not exists (select 1 from sky_posts where id = p_post and status = 'published' and author <> auth.uid()) then
    raise exception 'not available';
  end if;
  if t ~* '[\w.+-]+@[\w-]+\.[\w.]+' or t ~* '(https?://|www\.)' or t ~ '@\w{2,}' or t ~ '(\+?\d[\d \-()]{8,}\d)' then
    raise exception 'personal info';
  end if;
  insert into sky_echoes (post_id, user_id, text) values (p_post, auth.uid(), t)
  on conflict (post_id, user_id) do update set text = excluded.text, created_at = now();
end $$;

-- Report: hidden for me at once; 3 different reports take it off the sky until it is looked at.
create or replace function public.sky_report(p_post uuid, p_reason text, p_block boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select author into a from sky_posts where id = p_post;
  if a is null or a = auth.uid() then return; end if;
  insert into sky_reports (post_id, user_id, reason) values (p_post, auth.uid(), p_reason) on conflict do nothing;
  if p_block then insert into sky_blocks (user_id, blocked) values (auth.uid(), a) on conflict do nothing; end if;
  if (select count(*) from sky_reports where post_id = p_post) >= 3 then
    update sky_posts set status = 'hidden' where id = p_post and status = 'published';
  end if;
end $$;

-- Moderation: pending posts go up after a short wait unless the word filter caught them.
-- Run every few minutes by pg_cron (free). Words live in a table so they can change without a release.
create table public.sky_blocked_words (word text primary key);
alter table public.sky_blocked_words enable row level security;

create or replace function public.sky_moderate() returns void
language plpgsql security definer set search_path = public as $$
begin
  update sky_posts p set status = 'rejected'
  where p.status = 'pending'
    and exists (select 1 from sky_blocked_words w where p.text ~* ('\m' || w.word || '\M'));
  update sky_posts set status = 'published', published_at = now()
  where status = 'pending' and created_at <= now() - interval '2 minutes';
end $$;

-- ───────────────────────── Account ─────────────────────────
-- "Hesabımı sil": removes the account and, through the cascades, everything above that is yours.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Lock everything down, then open only what the app needs.
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.open_share(uuid) to anon, authenticated;
grant execute on function
  public.sky_publish(text, text, text, text), public.sky_withdraw(uuid), public.my_posts(),
  public.sky_feed(text, text, int, uuid[]), public.sky_light(uuid, text), public.sky_unlight(uuid),
  public.sky_echo(uuid, text), public.sky_report(uuid, text, boolean), public.delete_account()
  to authenticated;
