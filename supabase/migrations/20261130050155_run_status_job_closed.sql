-- A new enum value must be committed before a later migration can use it.
alter type public.run_status add value if not exists 'job_closed';
