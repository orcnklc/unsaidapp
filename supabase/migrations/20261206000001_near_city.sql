-- Yakınımdakiler: the same rough region (3 letters of the area name, about 150 km), not the exact 40 km box.
-- In a big city the next box over is often just across town. Only the area name is compared, as before.
create or replace function public.sky_feed(p_theme text, p_cell text default null, p_limit integer default 14, p_exclude uuid[] default '{}'::uuid[])
returns table(id uuid, text text, theme text, published_at timestamptz, glow integer, mine_light text)
language sql stable security definer set search_path to 'public'
as $$
  select p.id, p.text, p.theme, p.published_at,
         glow((select count(*) from sky_lights l where l.post_id = p.id)),
         (select l.kind from sky_lights l where l.post_id = p.id and l.user_id = auth.uid())
  from sky_posts p
  where p.status = 'published'
    and p.author <> auth.uid()
    and not (p.id = any(p_exclude))
    and (p_theme = 'yeni' or (p_theme = 'yakin' and p.cell is not null and p_cell is not null and left(p.cell, 3) = left(p_cell, 3)) or p.theme = p_theme)
    and not exists (select 1 from sky_hidden h where h.user_id = auth.uid() and h.post_id = p.id)
    and not exists (select 1 from sky_reports r where r.user_id = auth.uid() and r.post_id = p.id)
    and not exists (select 1 from sky_blocks b where b.user_id = auth.uid() and b.blocked = p.author)
  order by case when p_theme = 'yeni' then p.published_at end desc nulls last, random()
  limit least(greatest(p_limit, 1), 30);
$$;

create or replace function public.sky_region(p_theme text, p_cell text default null, p_before timestamptz default null, p_limit integer default 60)
returns table(id uuid, text text, theme text, published_at timestamptz, glow integer, mine_light text)
language sql stable security definer set search_path to 'public'
as $$
  select p.id, p.text, p.theme, p.published_at,
         glow((select count(*) from sky_lights l where l.post_id = p.id)),
         (select l.kind from sky_lights l where l.post_id = p.id and l.user_id = auth.uid())
  from sky_posts p
  where p.status = 'published'
    and p.author <> auth.uid()
    and (p_before is null or p.published_at < p_before)
    and (p_theme = 'yeni' or (p_theme = 'yakin' and p.cell is not null and p_cell is not null and left(p.cell, 3) = left(p_cell, 3)) or p.theme = p_theme)
    and not exists (select 1 from sky_hidden h where h.user_id = auth.uid() and h.post_id = p.id)
    and not exists (select 1 from sky_reports r where r.user_id = auth.uid() and r.post_id = p.id)
    and not exists (select 1 from sky_blocks b where b.user_id = auth.uid() and b.blocked = p.author)
  order by p.published_at desc, p.id
  limit least(greatest(p_limit, 1), 100);
$$;
