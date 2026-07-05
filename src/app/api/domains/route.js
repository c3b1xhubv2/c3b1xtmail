import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function envDomains() {
  return (process.env.NEXT_PUBLIC_DOMAINS || "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

// GET /api/domains  → public list for the picker
export async function GET() {
  try {
    const { data } = await supabaseAdmin()
      .from("domains")
      .select("domain")
      .order("created_at", { ascending: true });
    const list = (data || []).map((r) => r.domain);
    return NextResponse.json({ domains: list.length ? list : envDomains() });
  } catch {
    return NextResponse.json({ domains: envDomains() });
  }
}

// POST /api/domains { domain }  → admin add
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
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
    return NextResponse.json({ error: "Format domain tidak valid" }, { status: 400 });
  }
  const { error } = await supabaseAdmin()
    .from("domains")
    .insert({ domain })
    .select();
  if (error && !String(error.message).includes("duplicate")) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, domain });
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
