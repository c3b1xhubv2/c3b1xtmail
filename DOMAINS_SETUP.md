# Domain verification & Cloudflare auto-setup

This adds a "bring your own domain" flow (public page + admin controls) with two
paths that work together:

- **DNS verification** — anyone can add their domain at `/domains`, point one MX
  record at your mail host, and the site verifies it via a DNS-over-HTTPS lookup.
  No API keys needed.
- **Cloudflare auto-setup** — for domains that live in *your* Cloudflare account,
  the admin panel can enable Email Routing and wire the catch-all to your worker
  automatically via the Cloudflare API.

## 1. Run the database migration

In the Supabase SQL editor, run:

```
db/migrations/002_domain_verification.sql
```

It adds verification columns to `domains` and marks existing domains as active
so they keep showing in the picker.

## 2. Set environment variables

See `.env.example`. The important new ones:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_MAIL_HOST` | MX target shown to users and accepted on verify (e.g. `mail.c3b1xpanel.my.id`). |
| `NEXT_PUBLIC_MX_PRIORITY` | Priority shown in setup instructions (default `10`). |
| `CLOUDFLARE_API_TOKEN` | Optional. Enables one-click Cloudflare setup. Scopes: Zone Read, Zone Settings Edit, Email Routing Rules Edit. |
| `CLOUDFLARE_EMAIL_WORKER` | The Worker script name mail is routed to. |

A domain also counts as verified automatically if its MX points at Cloudflare
Email Routing (`*.mx.cloudflare.net`), so both infra styles are supported.

## 3. How it flows

**Public (`/domains`)**
1. User types their domain → clicks **Verifikasi & Aktifkan**.
2. Site does a live MX lookup. If MX points at `NEXT_PUBLIC_MAIL_HOST` (or
   Cloudflare Email Routing), the domain is saved as **active** and appears in
   the picker on the home page. Otherwise it shows setup instructions.

**Admin (`/admin` → Domain tab)**
- **Tambah** adds a domain and immediately attempts Cloudflare setup + MX check.
- **Setup Cloudflare** runs the Cloudflare API: finds the zone, enables Email
  Routing (adds/locks MX + SPF), sets catch-all → your worker, then re-checks.
- **Cek MX** re-runs the DNS verification only.

## Notes / limitations

- Cloudflare Email Routing only works for domains that are **zones in your
  Cloudflare account**. External domains must instead point MX at a mail host you
  actually run (set as `NEXT_PUBLIC_MAIL_HOST`).
- Cloudflare assigns **randomized per-zone MX hostnames** — the code reads the
  real records from the API instead of hardcoding them.
- Verified domains are public: anyone can generate addresses on them and read the
  mail. This is stated in the FAQ on `/domains`.
