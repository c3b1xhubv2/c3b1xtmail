import crypto from "crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "./supabase";

export const COOKIE = "c3admin";

export function sha256(s) {
  return crypto.createHash("sha256").update(String(s)).digest("hex");
}

// The hash the correct password should produce. Falls back to ADMIN_PASSWORD
// env (default "admin") until a password is set/changed in the admin panel.
export async function currentHash() {
  try {
    const { data } = await supabaseAdmin()
      .from("app_settings")
      .select("admin_password_hash")
      .eq("id", 1)
      .maybeSingle();
    if (data?.admin_password_hash) return data.admin_password_hash;
  } catch {}
  return sha256(process.env.ADMIN_PASSWORD || "admin");
}

export async function isAdmin() {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return false;
  try {
    return token === (await currentHash());
  } catch {
    return false;
  }
}
