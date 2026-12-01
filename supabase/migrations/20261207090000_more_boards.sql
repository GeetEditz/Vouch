-- Boards that each listed at least one India tech job when checked on 2026-12-01
-- with scripts/verify-boards.ts.
insert into public.boards (provider, board, company_name, added_by) values
  ('ashby', 'clickhouse', 'ClickHouse', 'seed'),
  ('ashby', 'harvey', 'Harvey', 'seed'),
  ('greenhouse', 'anthropic', 'Anthropic', 'seed'),
  ('greenhouse', 'databricks', 'Databricks', 'seed'),
  ('greenhouse', 'tripactions', 'Navan', 'seed')
on conflict do nothing;
