import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyDomainMx } from "@/lib/dns";
import { MAIL_HOST } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

// POST /api/domains/verify { domain }
// Public "bring your own domain" check. A domain only becomes usable
// (verified) once its MX record actually points at us / Cloudflare Email
// Routing — which proves the requester controls the DNS.
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const domain = String(body.domain || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^@/, "");

  if (!DOMAIN_RE.test(domain)) {
    return NextResponse.json(
      { error: "Masukkan domain yang valid, mis. domainku.com" },
      { status: 400 }
    );
  }

  const mx = await verifyDomainMx(domain);
  const now = new Date().toISOString();
  const db = supabaseAdmin();

  if (mx.ok) {
    // Persist as a verified, usable domain (create or update).
    await db.from("domains").upsert(
      {
        domain,
        source: "public",
        verified: true,
        status: "active",
        mx_found: mx.mxSummary || null,
        checked_at: now,
        verified_at: now,
      },
      { onConflict: "domain" }
    );
  } else {
    // Don't create junk rows for unverified attempts, but keep an existing
    // row's last-checked info fresh if it's already tracked.
    await db
      .from("domains")
      .update({ mx_found: mx.mxSummary || null, checked_at: now })
      .eq("domain", domain);
  }

  return NextResponse.json({
    domain,
    verified: mx.ok,
    provider: mx.provider, // "cloudflare" | "custom" | null
    mailHost: MAIL_HOST,
    mx: mx.records,
    detected: mx.mxSummary,
  });
}
