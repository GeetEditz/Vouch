-- Keka, Recruitee and Freshteam boards found through careers links, each listing an India
-- tech job when probed on 2026-11-30 with scripts/verify-boards.ts.
insert into public.boards (provider, board, company_name, added_by) values
  ('freshteam', 'datautechnologies', 'DataU Technologies', 'seed'),
  ('freshteam', 'ecsme', 'ECS', 'seed'),
  ('freshteam', 'indusnet', 'Indus Net Technologies', 'seed'),
  ('freshteam', 'nxtwave', 'NxtWave', 'seed'),
  ('freshteam', 'remotestar-team', 'RemoteStar', 'seed'),
  ('freshteam', 'sequoiaat', 'Sequoia Applied Technologies', 'seed'),
  ('freshteam', 'smartxtech', 'SmartX Technologies', 'seed'),
  ('freshteam', 'stratus', 'Stratus', 'seed'),
  ('keka', 'hr', 'Keka', 'seed'),
  ('recruitee', 'box8', 'BOX8', 'seed'),
  ('recruitee', 'deephealth', 'DeepHealth', 'seed')
on conflict do nothing;
