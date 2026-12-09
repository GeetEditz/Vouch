-- Local demo data. Every company and person is fictional and every address is on
-- the reserved .example domain, so nothing here can ever be delivered.
-- Sign in as demo@vouch.local (magic link lands in Mailpit, http://127.0.0.1:54324).

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated', 'demo@vouch.local',
  extensions.crypt('vouch-demo-password', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Aarav Sharma"}',
  now() - interval '40 days', now(),
  '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(),
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  '{"sub":"11111111-1111-4111-8111-111111111111","email":"demo@vouch.local","email_verified":true}',
  'email', now(), now(), now()
);

do $seed$
declare
  demo constant uuid := '11111111-1111-4111-8111-111111111111';
  company_names constant text[] := array[
    'Northwind Labs', 'Kestrel Pay', 'Meridian Cloud', 'Quanta Retail', 'Lumen Health', 'Orbit Freight',
    'Cobalt Systems', 'Saffron Social', 'Harbor Analytics', 'Tessellate', 'Juniper Mobility', 'Basalt Security'];
  domains constant text[] := array[
    'northwind.example', 'kestrelpay.example', 'meridian.example', 'quanta.example', 'lumenhealth.example', 'orbitfreight.example',
    'cobalt.example', 'saffron.example', 'harbor.example', 'tessellate.example', 'juniper.example', 'basalt.example'];
  sizes constant int[] := array[120, 850, 2400, 5600, 340, 190, 75, 1300, 60, 28, 460, 210];
  titles constant text[] := array[
    'Frontend Engineer', 'Senior Frontend Engineer', 'Full Stack Developer', 'Backend Engineer (Node.js)',
    'Software Engineer II', 'Product Engineer', 'React Developer', 'Platform Engineer'];
  places constant text[] := array['Bengaluru', 'Hyderabad', 'Pune', 'Gurugram', 'Mumbai', 'Chennai'];
  first_names constant text[] := array['Priya', 'Rohan', 'Neha', 'Vikram', 'Ananya', 'Karthik', 'Meera', 'Siddharth', 'Isha', 'Arjun', 'Divya', 'Nikhil'];
  last_names constant text[] := array['Iyer', 'Mehta', 'Reddy', 'Kapoor', 'Nair', 'Banerjee', 'Joshi', 'Menon', 'Gupta', 'Rao', 'Pillai', 'Das'];
  roles constant text[] := array['Senior Software Engineer', 'Engineering Manager', 'Software Engineer', 'Talent Partner', 'Staff Engineer'];
  statuses constant public.run_status[] := array[
    'awaiting_approval', 'finding_emails', 'completed', 'completed', 'sending', 'completed', 'partial', 'completed',
    'failed', 'completed', 'completed', 'awaiting_approval', 'completed', 'completed', 'partial', 'completed',
    'completed', 'failed', 'completed', 'completed', 'completed', 'completed', 'completed', 'completed']::public.run_status[];

  company_id uuid;
  job_id uuid;
  run_id uuid;
  contact record;
  inbound_id uuid;
  c int;
  j int;
  r int;
  p int;
  k int;
  started timestamptz;
  thread text;
  first_name text;
  full_name text;
  job record;
  state public.run_status;
begin
  update public.profiles set
    full_name = 'Aarav Sharma',
    headline = 'Frontend Engineer',
    experience_years = 3,
    onboarded = true,
    talent = '{"currentCtc":"18 LPA","expectedCtc":"26 LPA","noticePeriod":"60 days","currentLocation":"Bengaluru","openToRelocation":true,"preferredLocations":["Bengaluru","Hyderabad"],"phone":"","availability":"Weekdays after 6 pm"}',
    links = '{"linkedin":"https://www.linkedin.com/in/example","github":"https://github.com/example"}',
    background = '{"skills":["React","TypeScript","Next.js","Tailwind CSS","Jest"],"work":[{"title":"Frontend Engineer","company":"Fernway Software","period":"2023 – Present"}],"education":[{"degree":"B.Tech Computer Science","school":"Example Institute of Technology","year":"2023"}]}'
  where id = demo;

  -- companies and their people
  for c in 1..12 loop
    insert into public.companies (name, domain, size, email_pattern, pattern_confidence)
    values (company_names[c], domains[c], sizes[c], '{first}.{last}', 0.920)
    returning id into company_id;

    for p in 1..5 loop
      first_name := first_names[((c + p * 5) % 12) + 1];
      full_name := first_name || ' ' || last_names[((c * 5 + p) % 12) + 1];
      insert into public.contacts (company_id, full_name, title, linkedin_url, email, email_status, source)
      values (
        company_id, full_name, roles[p], 'https://www.linkedin.com/in/example',
        lower(replace(full_name, ' ', '.')) || '@' || domains[c],
        case when p = 5 then 'risky' else 'verified' end::public.email_status,
        'seed'
      );
    end loop;
  end loop;

  -- jobs and matches
  for j in 1..36 loop
    c := ((j - 1) % 12) + 1;
    select id into company_id from public.companies where domain = domains[c];
    insert into public.jobs (source, external_id, company_id, title, locations, remote, exp_min, exp_max, skills, description, url, posted_at)
    values (
      (array['greenhouse', 'lever', 'instahyre'])[(j % 3) + 1]::public.job_source,
      'demo-' || j,
      company_id,
      titles[((j - 1) % 8) + 1],
      array[places[(j % 6) + 1]],
      j % 4 = 0,
      1 + (j % 3),
      4 + (j % 4),
      case j % 4
        when 0 then array['react', 'typescript', 'next.js', 'graphql']
        when 1 then array['react', 'typescript', 'tailwind css', 'jest']
        when 2 then array['node.js', 'postgresql', 'typescript', 'aws']
        else array['react', 'node.js', 'python', 'docker']
      end,
      'We are looking for an engineer to build and own customer-facing features end to end. You will work closely with design and product, and care about performance and accessibility.',
      'https://careers.' || domains[c] || '/jobs/' || j,
      now() - make_interval(hours => j * 7)
    )
    returning id into job_id;

    insert into public.job_matches (user_id, job_id, score, matched_skills, reasons)
    values (
      demo, job_id, 95 - ((j * 7) % 41),
      case j % 4
        when 0 then array['react', 'typescript', 'next.js']
        when 1 then array['react', 'typescript', 'tailwind css']
        when 2 then array['typescript']
        else array['react']
      end,
      'Strong overlap with your React and TypeScript work.'
    );
  end loop;

  -- runs 1..24, newest first
  for r in 1..24 loop
    state := statuses[r];
    started := case when r = 1 then now() - interval '4 minutes'
                    else now() - make_interval(hours => (r - 2) * 11 + 26) end;

    select jb.id, jb.title, jb.url, jb.company_id, co.name as company_name into job
    from public.jobs jb join public.companies co on co.id = jb.company_id
    where jb.external_id = 'demo-' || r;

    insert into public.runs (user_id, job_id, trigger, status, outcome, error, created_at, updated_at)
    values (
      demo, job.id,
      case when r % 5 = 0 then 'auto' else 'manual' end::public.run_trigger,
      state,
      case when r = 10 then 'got_referral' end::public.run_outcome,
      case when state = 'failed' then 'No verified email addresses were found for this company.' end,
      started, started + interval '6 minutes'
    )
    returning id into run_id;

    if state in ('queued', 'finding_people', 'failed') then
      continue;
    end if;

    -- Jobs 1-12 and 13-24 repeat companies, so each pass takes different people.
    k := 0;
    for contact in
      select ct.id, ct.full_name, ct.email, ct.email_status from public.contacts ct
      where ct.company_id = job.company_id
      order by ct.email
      offset case when r <= 12 then 0 else 2 end
      limit 2
    loop
      k := k + 1;
      insert into public.run_contacts (run_id, user_id, contact_id, rank, reason)
      values (run_id, demo, contact.id, k, case when k = 1 then 'Same team' else 'Engineering manager' end);

      if state in ('finding_emails', 'drafting') or contact.email_status <> 'verified' then
        continue;
      end if;
      if state = 'partial' and k = 2 then
        continue;
      end if;

      thread := 'demo-thread-' || r || '-' || k;
      first_name := split_part(contact.full_name, ' ', 1);

      insert into public.outreach (
        user_id, run_id, contact_id, kind, subject, body, status,
        scheduled_for, sent_at, gmail_message_id, gmail_thread_id, created_at
      ) values (
        demo, run_id, contact.id, 'referral',
        'Referral request — ' || job.title || ' at ' || job.company_name,
        'Hi ' || first_name || E',\n\nI''m Aarav Sharma, currently a Frontend Engineer with 3 years of experience. I''m applying for '
          || job.title || ' at ' || job.company_name || E' and was hoping you might refer me.\n\nJob link: ' || job.url
          || E'\n\nThanks,\nAarav Sharma\n\nIf you''d rather not receive messages like this, just reply ''stop''.',
        case state when 'awaiting_approval' then 'draft' when 'sending' then 'scheduled' else 'sent' end::public.outreach_status,
        case when state = 'sending' then now() + make_interval(mins => k * 5)
             when state <> 'awaiting_approval' then started + make_interval(mins => k * 4) end,
        case when state in ('completed', 'partial') then started + make_interval(mins => k * 4) end,
        case when state in ('completed', 'partial') then 'demo-msg-' || r || '-' || k end,
        case when state in ('completed', 'partial') then thread end,
        started
      );

      -- Upcoming follow-ups on recent runs that nobody has answered.
      if state = 'completed' and r in (6, 8, 11) then
        insert into public.outreach (user_id, run_id, contact_id, kind, subject, body, status, scheduled_for, followup_index)
        values (
          demo, run_id, contact.id, 'followup',
          'Re: Referral request — ' || job.title || ' at ' || job.company_name,
          'Hello ' || first_name || E',\n\nI wanted to follow up on my last email regarding the ' || job.title
            || E' role. Please let me know your thoughts whenever convenient.\n\nThanks,\nAarav Sharma\n\nIf you''d rather not receive messages like this, just reply ''stop''.',
          'scheduled', now() + make_interval(hours => r + k), 1
        );
      end if;
    end loop;
  end loop;

  -- replies (runs 3, 4, 10, 13)
  for r in select unnest(array[3, 4, 10, 13]) loop
    select o.user_id, o.run_id, o.contact_id, o.gmail_thread_id, o.to_email, o.sent_at, o.subject
      into contact
    from public.outreach o
    where o.gmail_thread_id like 'demo-thread-' || r || '-%' and o.kind = 'referral'
    order by o.gmail_thread_id limit 1;

    insert into public.inbound_messages (user_id, gmail_thread_id, gmail_message_id, from_email, received_at, snippet, body, classification, sentiment)
    values (
      demo, contact.gmail_thread_id, 'demo-reply-' || r, contact.to_email, contact.sent_at + interval '3 hours',
      case r
        when 3 then 'Happy to refer you. Could you share your resume and notice period?'
        when 4 then 'What are your salary expectations for this role?'
        when 10 then 'Done, I have submitted your referral. All the best!'
        else 'Sorry, we have closed hiring for this position.'
      end,
      case r
        when 3 then E'Hi Aarav,\n\nHappy to refer you. Could you share your resume and notice period?\n\nThanks'
        when 4 then E'Hi,\n\nWhat are your salary expectations for this role?'
        when 10 then E'Done, I have submitted your referral. All the best!'
        else E'Sorry, we have closed hiring for this position.'
      end,
      jsonb_build_object('confidence', case r when 4 then 0.62 else 0.91 end),
      case r when 13 then 'negative' when 4 then 'neutral' else 'positive' end::public.sentiment
    )
    returning id into inbound_id;

    if r = 3 then
      insert into public.auto_reply_actions (user_id, inbound_id, categories, draft_body, confidence, status, send_after)
      values (demo, inbound_id, array['talent_details', 'resume'],
        E'Thank you! I have attached my resume. My notice period is 60 days.\n\nThanks,\nAarav Sharma', 0.910, 'sent', contact.sent_at + interval '5 hours');
      insert into public.outreach (user_id, run_id, contact_id, to_email, kind, subject, body, status, sent_at, gmail_message_id, gmail_thread_id)
      values (demo, contact.run_id, contact.contact_id, contact.to_email, 'auto_reply', 'Re: ' || contact.subject,
        E'Thank you! I have attached my resume. My notice period is 60 days.\n\nThanks,\nAarav Sharma', 'sent', contact.sent_at + interval '5 hours', 'demo-auto-3', contact.gmail_thread_id);
    elsif r = 4 then
      insert into public.auto_reply_actions (user_id, inbound_id, categories, draft_body, confidence, status)
      values (demo, inbound_id, array['talent_details'],
        E'Thanks for getting back to me. My expected CTC is 26 LPA.\n\nThanks,\nAarav Sharma', 0.620, 'needs_user');
    end if;
  end loop;

  insert into public.connected_accounts (user_id, provider, email, scopes, status, connected_at)
  values (demo, 'google', 'demo@vouch.local',
    array['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.readonly'], 'active',
    now() - interval '30 days');

  -- timeline events, derived from what was just seeded
  insert into public.run_events (run_id, user_id, type, message, created_at)
  select ru.id, ru.user_id, 'picked',
    case when ru.trigger = 'auto' then 'Picked by Autopilot · ' || m.score || '% match' else 'Run started by you' end,
    ru.created_at
  from public.runs ru
  join public.job_matches m on m.user_id = ru.user_id and m.job_id = ru.job_id
  where ru.user_id = demo;

  insert into public.run_events (run_id, user_id, type, message, created_at)
  select rc.run_id, demo, 'people_found', 'Found ' || count(*) || ' people', min(ru.created_at) + interval '1 minute'
  from public.run_contacts rc join public.runs ru on ru.id = rc.run_id
  group by rc.run_id;

  insert into public.run_events (run_id, user_id, type, message, created_at)
  select o.run_id, o.user_id, 'sent',
    'Sent to ' || split_part(ct.full_name, ' ', 1) || ' ' || left(split_part(ct.full_name, ' ', 2), 1) || '. (' || ct.title || ')',
    o.sent_at
  from public.outreach o join public.contacts ct on ct.id = o.contact_id
  where o.user_id = demo and o.kind = 'referral' and o.status = 'sent';

  insert into public.run_events (run_id, user_id, type, message, created_at)
  select o.run_id, o.user_id, 'reply', 'Reply received — ' || i.sentiment, i.received_at
  from public.inbound_messages i
  join public.outreach o on o.user_id = i.user_id and o.gmail_thread_id = i.gmail_thread_id and o.kind = 'referral'
  where i.user_id = demo;

  update public.runs set status = 'replied'
  where user_id = demo and id in (
    select o.run_id from public.inbound_messages i
    join public.outreach o on o.user_id = i.user_id and o.gmail_thread_id = i.gmail_thread_id
    where i.user_id = demo and i.sentiment = 'positive'
  );

  insert into public.blocked_companies (user_id, name, domain) values (demo, 'Initech', 'initech.example');

  insert into public.notifications (user_id, type, title, body, link, read_at, created_at) values
    (demo, 'run_completed', 'Drafts ready for review', 'Frontend Engineer at Northwind Labs', '/activity?tab=drafts', null, now() - interval '3 minutes'),
    (demo, 'needs_you', 'A reply needs you', 'A question about salary expectations at Quanta Retail', '/activity?tab=needs-you', null, now() - interval '2 hours'),
    (demo, 'reply_received', 'New reply from Meridian Cloud', 'Happy to refer you. Could you share your resume?', '/activity?tab=responses', null, now() - interval '5 hours'),
    (demo, 'run_failed', 'Run failed', 'No verified email addresses were found.', '/activity', now() - interval '1 day', now() - interval '3 days'),
    (demo, 'daily_limit', 'Daily run limit reached', 'Your limit resets at midnight.', '/upgrade', now() - interval '2 days', now() - interval '4 days');

  insert into public.usage_daily (user_id, day, runs_used, emails_sent)
  values (demo, public.user_today(demo), 1, 0);
end
$seed$;

-- Second demo user: a paid plan whose Gmail is past warm-up, so email sends
-- automatically by default. Sign in as demo-paid@vouch.local.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000',
  '22222222-2222-4222-8222-222222222222',
  'authenticated', 'authenticated', 'demo-paid@vouch.local',
  extensions.crypt('vouch-demo-password', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Ishaan Verma"}',
  now() - interval '60 days', now(),
  '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(),
  '22222222-2222-4222-8222-222222222222',
  '22222222-2222-4222-8222-222222222222',
  '{"sub":"22222222-2222-4222-8222-222222222222","email":"demo-paid@vouch.local","email_verified":true}',
  'email', now(), now(), now()
);

do $paid$
declare
  paid constant uuid := '22222222-2222-4222-8222-222222222222';
  job record;
  contact record;
  new_run uuid;
  r int := 0;
  started timestamptz;
begin
  update public.profiles set
    full_name = 'Ishaan Verma',
    headline = 'Backend Engineer',
    experience_years = 5,
    plan = 'sprint',
    plan_expires_at = now() + interval '60 days',
    onboarded = true
  where id = paid;

  insert into public.connected_accounts (user_id, provider, email, scopes, status, connected_at)
  values (paid, 'google', 'demo-paid@vouch.local',
    array['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.readonly'], 'active',
    now() - interval '45 days');

  insert into public.job_matches (user_id, job_id, score, matched_skills, reasons)
  select paid, id, 90 - (row_number() over (order by external_id))::int, array['typescript'], 'Backend overlap.'
  from public.jobs where created_by is null;

  for job in
    select j.id, j.title, j.url, j.company_id, c.name as company_name
    from public.jobs j join public.companies c on c.id = j.company_id
    where j.external_id in ('demo-3', 'demo-7', 'demo-11')
    order by j.external_id
  loop
    r := r + 1;
    started := now() - make_interval(hours => r * 30);
    insert into public.runs (user_id, job_id, trigger, status, created_at, updated_at)
    values (paid, job.id, 'auto', case when r = 1 then 'sending' else 'completed' end::public.run_status,
      started, started + interval '5 minutes')
    returning id into new_run;

    insert into public.run_events (run_id, user_id, type, message, created_at)
    values (new_run, paid, 'picked', 'Picked by Autopilot', started);

    for contact in
      select ct.id, ct.full_name, ct.email, ct.title from public.contacts ct
      where ct.company_id = job.company_id and ct.email_status = 'verified'
      order by ct.email limit 2
    loop
      insert into public.run_contacts (run_id, user_id, contact_id) values (new_run, paid, contact.id);
      insert into public.outreach (
        user_id, run_id, contact_id, kind, subject, body, status, scheduled_for, sent_at, gmail_thread_id
      ) values (
        paid, new_run, contact.id, 'referral',
        'Referral request — ' || job.title || ' at ' || job.company_name,
        'Hi ' || split_part(contact.full_name, ' ', 1) || E',\n\nI''m Ishaan Verma. I''m applying for ' || job.title
          || E' and was hoping you might refer me.\n\nJob link: ' || job.url
          || E'\n\nThanks,\nIshaan Verma\n\nIf you''d rather not receive messages like this, just reply ''stop''.',
        case when r = 1 then 'scheduled' else 'sent' end::public.outreach_status,
        case when r = 1 then now() + interval '2 hours' else started + interval '3 minutes' end,
        case when r > 1 then started + interval '3 minutes' end,
        case when r > 1 then 'paid-thread-' || r || '-' || contact.email end
      );
    end loop;
  end loop;

  insert into public.notifications (user_id, type, title, body, link)
  values (paid, 'daily_digest', 'Yesterday’s summary', '2 companies, 4 emails sent.', '/activity');
end
$paid$;

---------------------------------------------------------------- everything above is fictional
update public.profiles set is_demo = true
where id in (select id from auth.users where email in ('demo@vouch.local', 'demo-paid@vouch.local'));
update public.companies set is_demo = true where domain like '%.example';
update public.jobs j set is_demo = true from public.companies c where c.id = j.company_id and c.is_demo;
update public.contacts p set is_demo = true from public.companies c where c.id = p.company_id and c.is_demo;
-- The demo people have already had the guided tours; e2e/tour.spec.ts resets this for itself.
update public.profiles set tours_seen = array['app', 'onboarding-1', 'onboarding-2', 'onboarding-3', 'onboarding-4', 'onboarding-5', 'onboarding-6']
where id in (select id from auth.users where email like '%@vouch.local');
