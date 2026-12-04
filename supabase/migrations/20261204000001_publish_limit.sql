-- The daily limit counts only words that are up in the sky now: taking one back gives its place back.
create or replace function public.sky_publish(p_local_id text, p_text text, p_theme text, p_cell text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); new_id uuid; t text := btrim(p_text); bad boolean;
begin
  if me is null then raise exception 'not signed in'; end if;
  if t ~* '[\w.+-]+@[\w-]+\.[\w.]+' or t ~* '(https?://|www\.)' or t ~ '@\w{2,}' or t ~ '(\+?\d[\d \-()]{8,}\d)' then
    raise exception 'personal info';
  end if;
  if (select count(*) from sky_posts where author = me and status = 'published' and created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily limit';
  end if;
  bad := exists (select 1 from sky_blocked_words w where t ~* ('\m' || w.word || '\M'));
  insert into sky_posts (author, local_id, text, theme, cell, status, published_at)
  values (me, p_local_id, t, p_theme, p_cell,
          case when bad then 'rejected' else 'published' end,
          case when bad then null else now() end)
  returning id into new_id;
  return new_id;
end $function$;
