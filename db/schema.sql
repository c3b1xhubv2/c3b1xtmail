-- Full reference schema for C3B1xTMAIL (Supabase / Postgres).
-- This documents the tables the app expects. If you already ran an earlier
-- setup, just apply db/migrations/002_domain_verification.sql instead.

-- Incoming messages shown in inboxes.
create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  to_address   text not null,
  from_address text,
  from_name    text,
  subject      text default '(no subject)',
  html         text,
  text         text,
  received_at  timestamptz not null default now()
);
create index if not exists messages_to_received_idx
  on public.messages (to_address, received_at desc);

-- Domains available for addresses, plus their verification state.
create table if not exists public.domains (
  domain        text primary key,
  created_at    timestamptz not null default now(),
  verified      boolean     not null default false,   -- shows in the picker when true
  status        text        not null default 'pending',-- pending | active | error
  source        text        not null default 'admin',  -- admin | public
  mx_found      text,                                   -- MX hosts detected at last check
  cf_zone_id    text,                                   -- Cloudflare zone id (if auto-configured)
  cf_configured boolean     not null default false,     -- Email Routing set up via API
  verified_at   timestamptz,
  checked_at    timestamptz
);

-- Single-row settings (admin password hash).
create table if not exists public.app_settings (
  id                  int primary key default 1,
  admin_password_hash text
);
