import { timingSafeEqual } from "node:crypto";
import { todayISO } from "@/lib/dates";
import { businessDaysSince, isBusinessDay, isPastDeadline, REMINDER_BUSINESS_DAYS } from "@/lib/signoffs/business-days";
import { audit, logEvent } from "@/lib/signoffs/data";
import { deemAccepted } from "@/lib/signoffs/finalize";
import { emailSigningLink } from "@/lib/signoffs/send-link";
import { tokenFor } from "@/lib/signoffs/tokens";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Vercel Schedules (vercel.json "signoff-reminders"), weekdays 9:00 Miami time.
// - Business day 2 and 4 after sending: an automatic reminder (once each).
// - Past the 5-business-day deadline: lock as Deemed accepted, PDF with the email log.
// Idempotent: reminders and deemed acceptance are de-duplicated in sheet_events.

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  const today = todayISO();
  const db = supabaseAdmin();
  const { data: sheets, error } = await db.from("sheets").select("id, number, sent_to, sent_at, deadline_at").eq("status", "sent");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const out: Record<string, unknown>[] = [];
  for (const s of sheets ?? []) {
    try {
      if (s.deadline_at && isPastDeadline(s.deadline_at, today)) {
        out.push({ id: s.id, deemed: await deemAccepted(s.id, today) });
        continue;
      }
      if (!s.sent_at || !s.sent_to?.email || !isBusinessDay(today)) continue;
      const day = businessDaysSince(todayISO(undefined, new Date(s.sent_at)), today);
      if (!(REMINDER_BUSINESS_DAYS as readonly number[]).includes(day)) continue;
      const { data: link } = await db
        .from("sign_links")
        .select("id")
        .eq("sheet_id", s.id)
        .eq("channel", "email")
        .is("used_at", null)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!link) continue;
      // Claim the reminder first so a repeated run never sends twice.
      const fresh = await logEvent(s.id, "reminder", { actor: "scheduler", detail: { automatic: true, businessDay: day, to: s.sent_to.email }, dedupeKey: `reminder:${s.id}:${day}` });
      if (!fresh) continue;
      const sent = await emailSigningLink(s.id, s.number, { name: s.sent_to.name ?? "", email: s.sent_to.email }, tokenFor("sign", link.id), s.deadline_at!, true);
      if (!sent.ok) await audit(s.id, "reminder.not_sent", { actor: "scheduler", detail: { reason: sent.reason } });
      out.push({ id: s.id, reminder: day, sent: sent.ok });
    } catch (e) {
      out.push({ id: s.id, error: (e as Error).message });
    }
  }
  return Response.json({ today, checked: sheets?.length ?? 0, results: out });
}
