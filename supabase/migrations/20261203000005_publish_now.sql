-- Words let go into the sky appear right away. The blocked-word check runs on the spot instead of
-- after a 2-minute wait; the minute job stays as a safety net for anything left pending.
create or replace function public.sky_publish(p_local_id text, p_text text, p_theme text, p_cell text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); new_id uuid; t text := btrim(p_text); bad boolean;
begin
  if me is null then raise exception 'not signed in'; end if;
  if t ~* '[\w.+-]+@[\w-]+\.[\w.]+' or t ~* '(https?://|www\.)' or t ~ '@\w{2,}' or t ~ '(\+?\d[\d \-()]{8,}\d)' then
    raise exception 'personal info';
  end if;
  if (select count(*) from sky_posts where author = me and created_at > now() - interval '1 day') >= 5 then
    raise exception 'daily limit';
  end if;
  bad := exists (select 1 from sky_blocked_words w where t ~* ('\m' || w.word || '\M'));
  insert into sky_posts (author, local_id, text, theme, cell, status, published_at)
  values (me, p_local_id, t, p_theme, p_cell,
          case when bad then 'rejected' else 'published' end,
          case when bad then null else now() end)
  returning id into new_id;
  return new_id;
end $$;
revoke all on function public.sky_publish(text, text, text, text) from public, anon;
grant execute on function public.sky_publish(text, text, text, text) to authenticated;
