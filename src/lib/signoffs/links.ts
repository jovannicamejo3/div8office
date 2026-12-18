import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSheetRow, type SheetRow } from "./data";
import { sha256, verifyToken } from "./tokens";

export type SignLink = { id: string; sheet_id: string; channel: "qr" | "email"; expires_at: string; used_at: string | null; revoked_at: string | null };

/** A GC signing link: authentic, stored, and still usable (or the sheet it was for). */
export async function resolveSignLink(token: string): Promise<
  { ok: true; link: SignLink; sheet: SheetRow } | { ok: false; reason: "invalid" | "expired" | "used"; sheet?: SheetRow }
> {
  const id = verifyToken("sign", token);
  if (!id) return { ok: false, reason: "invalid" };
  const { data } = await supabaseAdmin().from("sign_links").select("id, sheet_id, channel, expires_at, used_at, revoked_at, token_hash").eq("id", id).maybeSingle();
  if (!data || data.token_hash !== sha256(token)) return { ok: false, reason: "invalid" };
  const sheet = await getSheetRow(data.sheet_id);
  if (!sheet) return { ok: false, reason: "invalid" };
  if (data.used_at || sheet.locked_at) return { ok: false, reason: "used", sheet };
  if (data.revoked_at || new Date(data.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired", sheet };
  if (sheet.status !== "draft" && sheet.status !== "sent") return { ok: false, reason: "expired", sheet };
  return { ok: true, link: data as SignLink, sheet };
}

/** A view-only share link (30 days). */
export async function resolveViewLink(token: string): Promise<{ ok: true; shareId: string; sheet: SheetRow; openedAt: string | null } | { ok: false; reason: "invalid" | "expired" }> {
  const id = verifyToken("view", token);
  if (!id) return { ok: false, reason: "invalid" };
  const { data } = await supabaseAdmin().from("sheet_shares").select("id, sheet_id, token_hash, expires_at, opened_at").eq("id", id).maybeSingle();
  if (!data || data.token_hash !== sha256(token)) return { ok: false, reason: "invalid" };
  if (new Date(data.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired" };
  const sheet = await getSheetRow(data.sheet_id);
  if (!sheet || !sheet.locked_at) return { ok: false, reason: "invalid" };
  return { ok: true, shareId: data.id, sheet, openedAt: data.opened_at };
}
