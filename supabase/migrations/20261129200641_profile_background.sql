-- The user's confirmed background (skills, work history, education). Kept apart
-- from resumes.parsed, which is whatever the parser read from a particular file.
alter table public.profiles add column background jsonb not null default '{}'::jsonb;
grant update (background) on public.profiles to authenticated;
