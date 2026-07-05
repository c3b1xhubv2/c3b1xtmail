# Ghostbox — disposable inbox (Next.js + Supabase + Vercel)

A small, polished temporary-email service. Users get a throwaway address on a
domain you own and watch messages arrive in real time. No accounts, no history.

The web app is the easy part. The piece most people forget is **actually
receiving email** — that is handled here by **Cloudflare Email Routing**, which
is free and forwards inbound mail to the app.

```
Someone emails  amber-koi42@mail.yourdomain.com
        │
        ▼
Cloudflare Email Routing (catch-all)  ──►  Email Worker (parses the mail)
        │
        ▼  HTTP POST /api/inbound  (with a shared secret)
Vercel (Next.js)  ──►  Supabase (stores the message)
        ▲
        └──  the website polls /api/messages and shows it
```

---

## What you need

- A **Supabase** account (free tier is fine).
- A **Vercel** account (free tier is fine).
- One or more **domains on Cloudflare** (nameservers pointed to Cloudflare).
  These are the domains your temporary addresses live on.
- Node.js 18+ locally if you want to run it before deploying.

---

## 1) Supabase

1. Create a new project. Wait for it to finish provisioning.
2. Open **SQL Editor → New query**, paste the contents of
   [`supabase/schema.sql`](./supabase/schema.sql), and **Run**.
3. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role** secret key → `SUPABASE_SERVICE_ROLE_KEY`
     (this is server-only; never put it in the browser)

---

## 2) Deploy the web app to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project → import the repo.** Framework is detected as
   Next.js automatically.
3. Add these **Environment Variables** (Settings → Environment Variables):

   | Name | Value |
   |------|-------|
   | `SUPABASE_URL` | your Supabase project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | your Supabase service-role key |
   | `INBOUND_SECRET` | a long random string you make up |
   | `NEXT_PUBLIC_DOMAINS` | `mail.yourdomain.com,inbox.otherdomain.com` |

4. Deploy. You will get a URL like `https://ghostbox-xyz.vercel.app`.
   (You can later add one of your domains as the site domain in
   **Settings → Domains** — optional, and can be different from the email
   domains.)

To run locally instead: copy `.env.local.example` to `.env.local`, fill it in,
then `npm install` and `npm run dev`.

---

## 3) Receive email (Cloudflare Email Routing)

Do this **once per email domain** in `NEXT_PUBLIC_DOMAINS`.

1. In the Cloudflare dashboard, open the domain → **Email → Email Routing** →
   enable it. Cloudflare adds the required **MX** and **TXT** records for you.
2. Deploy the worker that forwards mail to your app:
   ```bash
   cd cloudflare
   npm install
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put WEBHOOK_URL      # https://YOUR-APP.vercel.app/api/inbound
   npx wrangler secret put WEBHOOK_SECRET   # same value as INBOUND_SECRET in Vercel
   ```
3. Back in **Email Routing → Routes**, set the **Catch-all address** to
   **Send to a Worker** and choose `ghostbox-email`. Save.

That is it. Any address `*@mail.yourdomain.com` now lands in the app.

> Using a subdomain like `mail.yourdomain.com` for mail keeps it separate from
> your main domain. If you route the root domain instead, the same steps apply.

---

## 4) Test

1. Open your Vercel URL. An address is generated automatically.
2. Send a normal email to it from any account.
3. Within a few seconds it appears in the inbox. Click to read it.

---

## Notes & limits

- **Privacy model:** addresses are public by design — anyone who knows one can
  read its mail. That is how disposable inboxes work; do not use them for
  anything sensitive.
- **Auto-cleanup:** the schema includes an optional `pg_cron` job to delete
  messages older than 24h. Enable it if you want inboxes to self-purge.
- **Attachments** are not stored in this simple version (body HTML/text only).
- **Abuse:** if you make this public, consider adding rate-limiting and blocking
  outbound-looking abuse. Out of scope for this starter.

## Project layout

```
src/app/page.jsx            the UI (address, live inbox, reader, animations)
src/app/api/inbound         webhook that stores incoming mail
src/app/api/messages        list / clear an inbox
src/app/api/message/[id]    delete one message
src/lib/supabase.js         server Supabase client (service role)
src/lib/domains.js          domain list + address generator
supabase/schema.sql         database table + indexes
cloudflare/                 email worker + wrangler config
```

---

## v2 — fitur baru

Yang ditambahkan di versi ini:

- **Buka alamat lama** — tombol "Buka alamat" untuk kembali ke inbox mana pun
  (mis. `arya159@c3b1.biz.id`) walau sudah pindah/klik alamat baru.
- **Buka lewat URL** — kunjungi `https://APP-MU.vercel.app/arya159@c3b1.biz.id`
  untuk langsung membuka inbox itu. Tombol **Bagikan** menyalin tautan ini.
- **Konfirmasi "Alamat baru"** — popup "Yakin buat alamat baru?" agar tidak
  kehilangan alamat secara tidak sengaja.
- **Tombol Muat ulang & Kosongkan** kini lebih jelas (berlabel, bukan ikon kecil).
- **Admin Dashboard** di `/admin`, dilindungi password:
  - Lihat inbox semua alamat (menu Inbox) dan loncat ke inbox mana pun.
  - Tambah / hapus domain sendiri (menu Domain).
  - Ubah password admin (menu Password).

### Yang harus dijalankan untuk v2

1. **Database:** buka Supabase → SQL Editor, jalankan lagi isi `supabase/schema.sql`
   (bagian v2 menambah tabel `domains` dan `app_settings`; aman dijalankan ulang).
2. **Env baru di Vercel:** tambahkan `ADMIN_PASSWORD` (password admin awal).
   `NEXT_PUBLIC_DOMAINS` sekarang hanya cadangan — dipakai jika tabel `domains`
   masih kosong. Setelah env diubah, **Redeploy**.
3. Buka `/admin`, login dengan `ADMIN_PASSWORD`, lalu tambahkan domainmu di menu
   Domain dan ganti password di menu Password.

> Penting: menambah domain di admin hanya menampilkannya di pemilih alamat. Agar
> email benar-benar masuk, tiap domain tetap wajib diaktifkan di Cloudflare Email
> Routing (catch-all → worker) seperti biasa.
