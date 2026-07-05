-- Migration: add verification + Cloudflare tracking to the domains table.
-- Safe to run multiple times. Run this in the Supabase SQL editor.

alter table public.domains
  add column if not exists verified      boolean     not null default false,
  add column if not exists status        text        not null default 'pending',  -- pending | active | error
  add column if not exists source        text        not null default 'admin',    -- admin | public
  add column if not exists mx_found       text,
  add column if not exists cf_zone_id     text,
  add column if not exists cf_configured  boolean     not null default false,
  add column if not exists verified_at    timestamptz,
  add column if not exists checked_at     timestamptz;

-- Grandfather every domain that already existed: treat it as live so it keeps
-- showing in the address picker after this migration runs.
update public.domains
   set verified = true,
       status   = 'active'
 where verified = false
   and status   = 'pending'
   and checked_at is null;

-- Make sure a domain can only appear once.
create unique index if not exists domains_domain_key on public.domains (domain);
