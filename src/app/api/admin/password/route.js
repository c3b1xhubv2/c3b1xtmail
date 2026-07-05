import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { sha256, currentHash, COOKIE, isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST { current, next } → change admin password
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
  if (sha256(body.current || "") !== (await currentHash())) {
    return NextResponse.json({ error: "Password lama salah" }, { status: 401 });
  }
  const next = String(body.next || "");
  if (next.length < 6) {
    return NextResponse.json({ error: "Password baru minimal 6 karakter" }, { status: 400 });
  }
  const hash = sha256(next);
  const { error } = await supabaseAdmin()
    .from("app_settings")
    .upsert({ id: 1, admin_password_hash: hash });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, hash, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
