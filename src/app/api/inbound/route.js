import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/inbound
// Called by the Cloudflare Email Worker (see /cloudflare/email-worker.js).
// Expected JSON body: { to, from, from_name, subject, html, text }
// Required header: x-webhook-secret === INBOUND_SECRET
export async function POST(req) {
  const secret = req.headers.get("x-webhook-secret");
  if (!secret || secret !== process.env.INBOUND_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const to = String(payload.to || "").trim().toLowerCase();
  if (!to || !to.includes("@")) {
    return NextResponse.json({ error: "Missing recipient" }, { status: 400 });
  }

  const row = {
    to_address: to,
    from_address: String(payload.from || "").trim().toLowerCase() || null,
    from_name: payload.from_name ? String(payload.from_name).slice(0, 200) : null,
    subject: payload.subject ? String(payload.subject).slice(0, 500) : "(no subject)",
    html: payload.html ? String(payload.html) : null,
    text: payload.text ? String(payload.text) : null,
  };

  const { error } = await supabaseAdmin().from("messages").insert(row);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
