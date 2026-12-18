import { logEvent } from "@/lib/signoffs/data";
import { verifyToken } from "@/lib/signoffs/tokens";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Public 1x1 email open pixel. ?k=sheet: a signing email (token id = sheet id);
// ?k=share: a share email (token id = share id). Opens are logged; nothing else.
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

export async function GET(req: Request, ctx: RouteContext<"/api/signoffs/open/[token]">) {
  const { token } = await ctx.params;
  const id = verifyToken("open", token);
  const k = new URL(req.url).searchParams.get("k");
  if (id) {
    try {
      if (k === "share") {
        await supabaseAdmin().from("sheet_shares").update({ opened_at: new Date().toISOString() }).eq("id", id).is("opened_at", null);
      } else {
        const ua = req.headers.get("user-agent")?.slice(0, 400) ?? null;
        await logEvent(id, "email_opened", { userAgent: ua, dedupeKey: `email_open:${id}:${new Date().toISOString().slice(0, 10)}` });
      }
    } catch {
      // A pixel never fails visibly.
    }
  }
  return new Response(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, private", "Content-Length": String(GIF.length) } });
}
