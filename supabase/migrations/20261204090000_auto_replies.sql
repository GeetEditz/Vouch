-- Auto-replies: why one is held, what it answers, and how it is sent.

alter table public.auto_reply_actions
  add column reasons text[] not null default '{}',
  add column attach_resume boolean not null default false,
  -- Message-ID of the email being answered, for threading.
  add column in_reply_to text,
  add column outreach_id uuid references public.outreach (id) on delete set null;
create index auto_reply_actions_outreach_idx on public.auto_reply_actions (outreach_id);
create index auto_reply_actions_due_idx on public.auto_reply_actions (send_after) where status = 'pending';

alter table public.outreach
  add column in_reply_to text,
  add column attach_resume boolean not null default false;
