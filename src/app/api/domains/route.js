import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isAdmin } from "@/lib/auth";
import { verifyDomainMx } from "@/lib/dns";
import { configureDomain } from "@/lib/cloudflare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function envDomains() {
  return (process.env.NEXT_PUBLIC_DOMAINS || "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

// GET /api/domains            → public: { domains: [verified domain strings] }
// GET /api/domains?detail=1   → admin:  { domains: [full rows] }
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const detail = searchParams.get("detail");

  if (detail) {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    try {
      const { data } = await supabaseAdmin()
        .from("domains")
        .select("*")
        .order("created_at", { ascending: true });
      return NextResponse.json({ domains: data || [] });
    } catch (e) {
      return NextResponse.json({ error: e.message }, { status: 500 });
    }
  }

  try {
    const { data } = await supabaseAdmin()
      .from("domains")
      .select("domain, verified")
      .eq("verified", true)
      .order("created_at", { ascending: true });
    const list = (data || []).map((r) => r.domain);
    return NextResponse.json({ domains: list.length ? list : envDomains() });
  } catch {
    return NextResponse.json({ domains: envDomains() });
  }
}

// POST /api/domains { domain, autoConfigure? }  → admin add (+ optional auto-setup)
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

  const db = supabaseAdmin();

  // Insert (ignore if it already exists).
  const { error: insErr } = await db
    .from("domains")
    .insert({ domain, source: "admin", status: "pending", verified: false });
  if (insErr && !String(insErr.message).toLowerCase().includes("duplicate")) {
    return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  // Try to fully set it up (Cloudflare) + verify DNS when possible.
  const autoConfigure = body.autoConfigure !== false; // default true
  let cf = { configured: false, reason: "skipped" };
  if (autoConfigure) {
    cf = await configureDomain(domain);
  }
  const mx = await verifyDomainMx(domain);

  const verified = Boolean(cf.configured || mx.ok);
  const patch = {
    verified,
    status: verified ? "active" : "pending",
    mx_found: mx.mxSummary || null,
    cf_configured: Boolean(cf.configured),
    cf_zone_id: cf.zoneId || null,
    checked_at: new Date().toISOString(),
    verified_at: verified ? new Date().toISOString() : null,
  };
  await db.from("domains").update(patch).eq("domain", domain);

  return NextResponse.json({ ok: true, domain, verified, cf, mx });
}

// DELETE /api/domains?domain=...  → admin remove
export async function DELETE(req) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const domain = String(searchParams.get("domain") || "").trim().toLowerCase();
  if (!domain) {
    return NextResponse.json({ error: "Missing domain" }, { status: 400 });
  }
  const { error } = await supabaseAdmin().from("domains").delete().eq("domain", domain);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
