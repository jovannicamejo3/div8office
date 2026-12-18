import type { Metadata } from "next";
import { Suspense } from "react";
import { GcSign } from "@/components/signoffs/gc-sign";
import { PublicFrame } from "@/components/signoffs/public-frame";
import { getJobSetup, loadSheet, logEvent, toDraft, toSignatureViews } from "@/lib/signoffs/data";
import { resolveSignLink } from "@/lib/signoffs/links";
import { sheetNumber } from "@/lib/signoffs/model";
import { requestInfo } from "@/lib/signoffs/tokens";
import { buildPaper, paperOpenings } from "@/lib/signoffs/view";

export const metadata: Metadata = { title: "Sign-off sheet", referrer: "no-referrer" };

// Public: the token is the access (no login). Unguessable, single-purpose,
// single-sheet, and checked again by every action on the page.
export default function SignPage({ params }: PageProps<"/s/[token]">) {
  return (
    <PublicFrame>
      <Suspense fallback={<div className="card h-96 animate-pulse" aria-busy="true" />}>
        <Content params={params} />
      </Suspense>
    </PublicFrame>
  );
}

async function Content({ params }: { params: PageProps<"/s/[token]">["params"] }) {
  const { token } = await params;
  const r = await resolveSignLink(token);
  if (!r.ok) {
    return (
      <div className="card mx-auto max-w-lg space-y-2 p-6 text-center">
        <h1 className="font-display text-2xl text-ink">{r.reason === "used" ? "Already signed" : r.reason === "expired" ? "This link expired" : "Link not found"}</h1>
        <p className="text-mute">
          {r.reason === "used"
            ? `${r.sheet ? sheetNumber(r.sheet.number) + " was" : "This sheet was"} signed and locked. Division Eight emailed the PDF.`
            : "Ask Division Eight Windows & Doors for a new signing link."}
        </p>
      </div>
    );
  }
  const { link, sheet } = r;
  const info = await requestInfo();
  const day = new Date().toISOString().slice(0, 10);
  await logEvent(sheet.id, "link_opened", { ip: info.ip, userAgent: info.userAgent, detail: { channel: link.channel }, dedupeKey: `open:${link.id}:${day}` });

  const [bundle, setup] = await Promise.all([loadSheet(sheet.id), getJobSetup(sheet.job_id)]);
  const draft = toDraft(bundle!);
  const model = buildPaper({ setup: setup!, template: bundle!.template, terms: bundle!.terms, draft, signatures: toSignatureViews(bundle!.signatures) });
  const openings = paperOpenings(setup!, draft);
  const rooms = [...new Map(openings.map((o) => [o.roomId, { id: o.roomId, name: o.room, floor: o.floor, openings: openings.filter((x) => x.roomId === o.roomId) }])).values()];

  return (
    <GcSign
      token={token}
      model={model}
      rooms={rooms}
      openings={openings.map((o) => ({ id: o.id, mark: o.mark, room: o.room }))}
      defaultName={sheet.sent_to?.name ?? ""}
      defaultContact={sheet.sent_to?.email ?? ""}
      deadline={sheet.status === "sent" ? sheet.deadline_at : null}
      blocked={model.sections.includes("checklist") ? model.unexplained.length : 0}
    />
  );
}
