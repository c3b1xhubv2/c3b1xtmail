// DNS-over-HTTPS MX lookups used to verify a domain's mail setup without
// needing any Cloudflare API access. Works for ANY domain, anywhere.
import { MAIL_HOST, CF_MX_SUFFIX } from "./config";

const DOH_ENDPOINTS = [
  { url: "https://cloudflare-dns.com/dns-query", accept: "application/dns-json" },
  { url: "https://dns.google/resolve", accept: "application/json" },
];

function parseMxData(data) {
  // MX rdata looks like: "10 route1.mx.cloudflare.net."
  const parts = String(data).trim().split(/\s+/);
  const priority = Number(parts[0]);
  const host = (parts[1] || "")
    .replace(/\.$/, "")
    .trim()
    .toLowerCase();
  return { priority: Number.isFinite(priority) ? priority : null, host };
}

// Returns an array of { priority, host } for the domain's MX records.
// Tries Cloudflare DoH first, then Google as a fallback.
export async function lookupMx(domain) {
  const name = String(domain || "").trim().toLowerCase();
  if (!name) return [];

  for (const ep of DOH_ENDPOINTS) {
    try {
      const res = await fetch(
        `${ep.url}?name=${encodeURIComponent(name)}&type=MX`,
        { headers: { accept: ep.accept }, cache: "no-store" }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const answers = Array.isArray(json.Answer) ? json.Answer : [];
      const mx = answers
        .filter((a) => a.type === 15 && a.data) // 15 = MX
        .map((a) => parseMxData(a.data))
        .filter((r) => r.host);
      // Return on first endpoint that actually answered (even if empty NOERROR).
      if (json.Status === 0) return mx;
    } catch {
      // try next endpoint
    }
  }
  return [];
}

// Verifies whether a domain's MX records point at our mail host OR at
// Cloudflare Email Routing. Returns a rich status object.
export async function verifyDomainMx(domain) {
  const records = await lookupMx(domain);
  let provider = null;
  const matched = records.filter((r) => {
    if (r.host === MAIL_HOST) {
      provider = provider || "custom";
      return true;
    }
    if (r.host.endsWith(CF_MX_SUFFIX)) {
      provider = provider || "cloudflare";
      return true;
    }
    return false;
  });
  return {
    ok: matched.length > 0,
    provider, // "cloudflare" | "custom" | null
    records, // all MX records we saw
    matched, // the ones that count
    mxSummary: records.map((r) => r.host).join(", "),
  };
}
