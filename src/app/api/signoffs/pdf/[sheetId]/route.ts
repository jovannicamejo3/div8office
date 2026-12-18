import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { getSheetRow, signedUrls } from "@/lib/signoffs/data";

// Staff: open a locked sheet's PDF (a short-lived signed Storage URL).
export async function GET(_req: Request, ctx: RouteContext<"/api/signoffs/pdf/[sheetId]">) {
  await requireSession();
  const { sheetId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(sheetId)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const row = await getSheetRow(sheetId);
  if (!row?.pdf_path) return NextResponse.json({ error: "No PDF for this sheet" }, { status: 404 });
  const url = (await signedUrls("signoff-pdfs", [row.pdf_path], 300)).get(row.pdf_path);
  if (!url) return NextResponse.json({ error: "PDF missing from storage" }, { status: 404 });
  return NextResponse.redirect(url, 302);
}
