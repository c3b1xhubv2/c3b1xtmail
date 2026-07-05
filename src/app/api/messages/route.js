import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanAddress(req) {
  const { searchParams } = new URL(req.url);
  const a = String(searchParams.get("address") || "").trim().toLowerCase();
  return a.includes("@") ? a : null;
}

// GET /api/messages?address=foo@bar.com
export async function GET(req) {
  const address = cleanAddress(req);
  if (!address) {
    return NextResponse.json({ error: "Bad address" }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin()
    .from("messages")
    .select("id, to_address, from_address, from_name, subject, html, text, received_at")
    .eq("to_address", address)
    .order("received_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ messages: data || [] });
}

// DELETE /api/messages?address=foo@bar.com  (clear the whole inbox)
export async function DELETE(req) {
  const address = cleanAddress(req);
  if (!address) {
    return NextResponse.json({ error: "Bad address" }, { status: 400 });
  }
  const { error } = await supabaseAdmin()
    .from("messages")
    .delete()
    .eq("to_address", address);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
