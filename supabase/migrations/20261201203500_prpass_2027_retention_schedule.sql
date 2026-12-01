-- Run retention in the database, without exposing a public endpoint.
create extension if not exists pg_cron;
select cron.schedule('prpass-retention-90d','15 6 * * *',$job$select public.prpass_purge();$job$);
