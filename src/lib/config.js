// ── Bring-your-own-domain configuration ─────────────────────────────
// These control the "Pakai domain sendiri" flow (public /domains page and
// the admin Domains tab).

// The MX target you tell users to point their domain at. Shown in the setup
// instructions and accepted during verification. Set NEXT_PUBLIC_MAIL_HOST in
// your environment to your real mail host (e.g. "mail.c3b1xpanel.my.id").
export const MAIL_HOST = (
  process.env.NEXT_PUBLIC_MAIL_HOST || "mail.c3b1xpanel.my.id"
)
  .trim()
  .toLowerCase();

// Priority shown in the setup instructions for the custom MX record.
export const MX_PRIORITY = Number(process.env.NEXT_PUBLIC_MX_PRIORITY || 10);

// A domain also counts as verified if its MX points at Cloudflare Email
// Routing (any host ending in this suffix). This lets the same flow work
// whether you run your own mail server OR use Cloudflare Email Routing.
export const CF_MX_SUFFIX = ".mx.cloudflare.net";
