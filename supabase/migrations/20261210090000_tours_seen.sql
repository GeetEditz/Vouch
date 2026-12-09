-- Which guided tours a person has finished or skipped, so each opens once per account
-- and not once per browser.
alter table public.profiles add column tours_seen text[] not null default '{}';

-- Anyone already set up has had their first look around.
update public.profiles set tours_seen = array['app'] where onboarded;

grant update (tours_seen) on public.profiles to authenticated;
