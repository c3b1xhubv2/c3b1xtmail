-- Ghostbox schema. Run this in Supabase → SQL Editor → New query → Run.

create extension if not exists "pgcrypto";

create table if not exists public.messages (
  id            uuid primary key default gen_random_uuid(),
  to_address    text not null,
  from_address  text,
  from_name     text,
  subject       text,
  html          text,
  text          text,
  received_at   timestamptz not null default now()
);

create index if not exists messages_to_address_idx on public.messages (to_address);
create index if not exists messages_received_at_idx on public.messages (received_at desc);

-- Lock the table down. The app reaches it only through the service-role key
-- (used server-side in the Next.js API routes), which bypasses RLS.
-- With RLS on and no policies, the public anon key can read nothing.
alter table public.messages enable row level security;

-- OPTIONAL: auto-purge messages older than 24h.
-- Enable pg_cron in Supabase (Database → Extensions), then run:
--   select cron.schedule('ghostbox-purge', '*/30 * * * *',
--     $$delete from public.messages where received_at < now() - interval '24 hours'$$);

-- ─────────────────────────────────────────────────────────────────────
-- v2: domains managed in DB + admin settings
-- Run these too (safe to re-run).
-- ─────────────────────────────────────────────────────────────────────

create table if not exists public.domains (
  domain      text primary key,
  created_at  timestamptz not null default now()
);

create table if not exists public.app_settings (
  id                  int primary key default 1,
  admin_password_hash text,
  constraint app_settings_single_row check (id = 1)
);

alter table public.domains enable row level security;
alter table public.app_settings enable row level security;

-- Optional: seed your current domains so they show up immediately.
-- insert into public.domains (domain) values
--   ('c3b1.web.id'), ('c3b1.biz.id'), ('c3b1xpanel.my.id')
-- on conflict (domain) do nothing;
