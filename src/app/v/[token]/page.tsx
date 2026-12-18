import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicFrame } from "@/components/signoffs/public-frame";
import { SheetPaper } from "@/components/signoffs/sheet-paper";
import { getJobSetup, loadSheet, signedUrls, toDraft, toSignatureViews } from "@/lib/signoffs/data";
import { resolveViewLink } from "@/lib/signoffs/links";
import { buildPaper } from "@/lib/signoffs/view";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Sign-off sheet", referrer: "no-referrer" };

// Public view-only link (30 days). Shows the locked sheet and its signed PDF.
export default function ViewPage({ params }: PageProps<"/v/[token]">) {
  return (
    <PublicFrame>
      <Suspense fallback={<div className="card h-96 animate-pulse" aria-busy="true" />}>
        <Content params={params} />
      </Suspense>
    </PublicFrame>
  );
}

async function Content({ params }: { params: PageProps<"/v/[token]">["params"] }) {
  const { token } = await params;
  const r = await resolveViewLink(token);
  if (!r.ok) {
    return (
      <div className="card mx-auto max-w-lg space-y-2 p-6 text-center">
        <h1 className="font-display text-2xl text-ink">{r.reason === "expired" ? "This link expired" : "Link not found"}</h1>
        <p className="text-mute">View-only links last 30 days. Ask Division Eight Windows &amp; Doors to share the sheet again.</p>
      </div>
    );
  }
  if (!r.openedAt) await supabaseAdmin().from("sheet_shares").update({ opened_at: new Date().toISOString() }).eq("id", r.shareId).is("opened_at", null);
  const [bundle, setup, urls] = await Promise.all([loadSheet(r.sheet.id), getJobSetup(r.sheet.job_id), signedUrls("signoff-pdfs", [r.sheet.pdf_path!], 600)]);
  const model = buildPaper({ setup: setup!, template: bundle!.template, terms: bundle!.terms, draft: toDraft(bundle!), signatures: toSignatureViews(bundle!.signatures) });
  const pdf = urls.get(r.sheet.pdf_path!);
  return (
    <div className="mx-auto max-w-[860px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(22px,5vw,32px)] leading-tight text-ink">
            {model.number} · {model.templateName}
          </h1>
          <p className="text-mute">
            {model.job.name} · {r.sheet.status === "signed" ? "Signed and locked" : "Deemed accepted and locked"}
          </p>
        </div>
        {pdf && (
          <a className="btn btn-primary" href={pdf} target="_blank" rel="noreferrer">
            Open the signed PDF
          </a>
        )}
      </div>
      <p className="text-sm text-mute">The PDF is the official record, with the audit trail. Its SHA-256 fingerprint: <span className="break-all font-mono text-xs">{r.sheet.pdf_sha256}</span></p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <SheetPaper model={model} />
      </div>
    </div>
  );
}
