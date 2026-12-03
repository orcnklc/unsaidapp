-- Publish waiting sky posts (and reject filtered ones) every minute. pg_cron is included in the Free plan.
create extension if not exists pg_cron;
select cron.schedule('sky-moderate', '* * * * *', $$select public.sky_moderate()$$);
