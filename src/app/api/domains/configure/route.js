import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isAdmin } from "@/lib/auth";
import { verifyDomainMx } from "@/lib/dns";
import { configureDomain, cfEnabled } from "@/lib/cloudflare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

// POST /api/domains/configure { domain }  → admin only.
// Runs the Cloudflare Email Routing auto-setup for a domain in the operator's
// Cloudflare account, then re-checks MX and stores the result.
export async function POST(req) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const domain = String(body.domain || "").trim().toLowerCase();
  if (!DOMAIN_RE.test(domain)) {
    return NextResponse.json({ error: "Format domain tidak valid" }, { status: 400 });
  }

  const cf = await configureDomain(domain);
  const mx = await verifyDomainMx(domain);
  const verified = Boolean(cf.configured || mx.ok);
  const now = new Date().toISOString();

  await supabaseAdmin()
    .from("domains")
    .upsert(
      {
        domain,
        verified,
        status: verified ? "active" : "pending",
        mx_found: mx.mxSummary || null,
        cf_configured: Boolean(cf.configured),
        cf_zone_id: cf.zoneId || null,
        checked_at: now,
        verified_at: verified ? now : null,
      },
      { onConflict: "domain" }
    );

  return NextResponse.json({
    ok: true,
    domain,
    verified,
    cfEnabled: cfEnabled(),
    cf,
    mx: { detected: mx.mxSummary, provider: mx.provider, records: mx.records },
  });
}
