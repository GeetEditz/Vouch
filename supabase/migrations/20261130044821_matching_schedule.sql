-- Nightly rescoring after ingestion (01:30–01:55 UTC, once the ingest windows are over).
alter table public.profiles add column matched_at timestamptz;

select cron.schedule('compute-matches', '30-55/5 1 * * *', $$select private.invoke_function('compute-matches')$$);
