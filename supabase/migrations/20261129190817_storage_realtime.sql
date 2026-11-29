-- Private resume bucket, Realtime publication and the retention job.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

-- Objects live at <user_id>/<file>. Upsert needs select + insert + update.
create policy resumes_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resumes_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resumes_objects_update on storage.objects for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resumes_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

alter publication supabase_realtime add table
  public.runs, public.run_events, public.outreach, public.notifications, public.profiles;

-- Inbound email bodies are kept for 90 days (runs daily at 03:00 IST).
select cron.schedule(
  'purge-inbound-bodies',
  '30 21 * * *',
  $$
    update public.inbound_messages
    set body = null, snippet = null
    where received_at < now() - interval '90 days' and (body is not null or snippet is not null)
  $$
);
