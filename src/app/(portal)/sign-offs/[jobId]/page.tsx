import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createSheet } from "@/app/(portal)/sign-offs/actions";
import { Button, ButtonLink } from "@/components/button";
import { Builder, type Step } from "@/components/signoffs/builder";
import { HistoryList } from "@/components/signoffs/history-list";
import { JobSetupPanel } from "@/components/signoffs/job-setup-panel";
import { UnsignedList } from "@/components/signoffs/unsigned-list";
import { requireSession } from "@/lib/auth/session";
import { todayISO } from "@/lib/dates";
import { getCurrentTemplates, getJobSetup, getTerms, listShares, listSheets, loadSheet, toDraft } from "@/lib/signoffs/data";
import { sectionLabel, sheetNumber } from "@/lib/signoffs/model";
import { areaLabel } from "@/lib/signoffs/view";

export const metadata: Metadata = { title: "Sign-offs" };

type Tab = "sheet" | "unsigned" | "history" | "setup";

export default function JobSignOffs({ params, searchParams }: PageProps<"/sign-offs/[jobId]">) {
  return (
    <Suspense fallback={<div className="card h-96 animate-pulse" aria-busy="true" />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Content({ params, searchParams }: Pick<PageProps<"/sign-offs/[jobId]">, "params" | "searchParams">) {
  await requireSession();
  const { jobId } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) notFound();
  const setup = await getJobSetup(jobId);
  if (!setup) notFound();
  const tab = (["unsigned", "history", "setup"].includes(one(sp.tab) ?? "") ? one(sp.tab) : "sheet") as Tab;

  return (
    <div className="space-y-5">
      <ButtonLink href="/sign-offs" variant="ghost" size="sm" className="-ml-3">
        ← All jobs
      </ButtonLink>
      <header>
        <h1 className="font-display text-[clamp(24px,5.5vw,36px)] leading-tight text-ink">Sign-off sheets</h1>
        <p className="mt-1 text-mute">
          {setup.job.name}
          {setup.job.gc ? ` · GC ${setup.job.gc}` : ""}
          {setup.job.proposal ? ` · Proposal ${setup.job.proposal}` : ""}
        </p>
      </header>
      <nav aria-label="Sign-off views" className="flex flex-wrap gap-1.5 border-b border-line pb-3">
        {(
          [
            ["sheet", "Build a sheet"],
            ["unsigned", "Unsigned"],
            ["history", "History"],
            ["setup", "Job setup"],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <Link
            key={k}
            href={k === "sheet" ? `/sign-offs/${jobId}` : `/sign-offs/${jobId}?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={`min-h-11 content-center rounded-2xl px-4 text-sm font-semibold transition-colors duration-150 ${
              tab === k ? "bg-[color-mix(in_srgb,var(--ink)_12%,transparent)] text-ink" : "text-mute hover:text-ink"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "sheet" && <SheetTab jobId={jobId} sheetId={one(sp.sheet)} step={one(sp.step)} />}
      {tab === "unsigned" && <UnsignedTab jobId={jobId} />}
      {tab === "history" && <HistoryTab jobId={jobId} />}
      {tab === "setup" && <JobSetupPanel jobId={jobId} setup={setup} />}
    </div>
  );
}

async function SheetTab({ jobId, sheetId, step }: { jobId: string; sheetId?: string; step?: string }) {
  const setup = (await getJobSetup(jobId))!;
  const templates = await getCurrentTemplates();

  if (!sheetId || !/^[0-9a-f-]{36}$/i.test(sheetId)) {
    const drafts = await listSheets(jobId, ["draft"]);
    return (
      <div className="space-y-6">
        {drafts.length > 0 && (
          <section className="card p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-ink">Drafts in progress</h2>
            <ul className="divide-y divide-line">
              {drafts.map((d) => (
                <li key={d.id}>
                  <Link href={`/sign-offs/${jobId}?sheet=${d.id}&step=area`} className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <span>
                      <span className="block font-semibold text-ink">
                        {sheetNumber(d.number)} · {d.templateName}
                      </span>
                      <span className="block text-sm text-mute">{areaLabel(setup, d.area)}</span>
                    </span>
                    <span className="text-sm text-mute">Open →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Start a new sheet: pick a template</h2>
          {setup.openings.length === 0 && (
            <p className="mb-3 text-sm text-mute">
              This job has no openings yet. Import them in <Link className="underline" href={`/sign-offs/${jobId}?tab=setup`}>Job setup</Link> first.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {templates.map((t) => (
              <form key={t.id} action={createSheet.bind(null, jobId, t.id)} className="card flex flex-col gap-3 p-4">
                <div className="flex-1">
                  <p className="font-semibold text-ink">{t.name}</p>
                  <p className="text-sm text-mute">{t.definition.sections.map(sectionLabel).join(" · ") || "Header, terms and signatures only"} </p>
                </div>
                <Button type="submit" size="sm" variant="secondary" aria-label={`Start a ${t.name} sheet`}>
                  Start this sheet
                </Button>
              </form>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const bundle = await loadSheet(sheetId);
  if (!bundle || bundle.sheet.job_id !== jobId) notFound();
  // A sheet keeps the template version and terms it was made with.
  const tpls = templates.some((t) => t.id === bundle.template.id) ? templates : [bundle.template, ...templates.filter((t) => t.key !== bundle.template.key)];
  const termsByVersion = Object.fromEntries(
    await Promise.all([...new Set(tpls.map((t) => t.terms_version))].map(async (v) => [v, v === bundle.terms.version ? bundle.terms : await getTerms(v)] as const)),
  );
  const s = bundle.sheet;
  const st = (["template", "area", "sign"].includes(step ?? "") ? step : "template") as Step;
  return (
    <Builder
      key={s.id + s.status}
      jobId={jobId}
      sheetId={s.id}
      setup={setup}
      templates={tpls}
      terms={termsByVersion}
      templateId={s.template_id}
      draft={toDraft(bundle)}
      step={st}
      sent={s.sent_to?.email ? { name: s.sent_to.name ?? "", email: s.sent_to.email, deadline: s.deadline_at ?? "" } : null}
    />
  );
}

async function UnsignedTab({ jobId }: { jobId: string }) {
  const setup = (await getJobSetup(jobId))!;
  const rows = await listSheets(jobId, ["sent", "deemed_accepted"]);
  const items = rows
    .filter((r) => r.status === "sent" || r.method === "email")
    .map((r) => ({ ...r, number: sheetNumber(r.number), area: areaLabel(setup, r.area) }));
  return <UnsignedList jobId={jobId} items={items} today={todayISO()} />;
}

async function HistoryTab({ jobId }: { jobId: string }) {
  const setup = (await getJobSetup(jobId))!;
  const rows = await listSheets(jobId, ["signed", "deemed_accepted"]);
  const roomName = new Map(setup.rooms.map((r) => [r.id, r.name]));
  const floorOf = new Map(setup.rooms.map((r) => [r.id, r.floor_id]));
  const floorName = new Map(setup.floors.map((f) => [f.id, f.name]));
  const shares = await listShares(rows.map((r) => r.id));
  const items = rows.map((r) => {
    const roomIds = setup.rooms.filter((rm) => r.area.floorIds.includes(rm.floor_id) || r.area.roomIds.includes(rm.id)).map((rm) => rm.id);
    const marks = setup.openings.filter((o) => roomIds.includes(o.room_id)).map((o) => o.mark);
    const punch = Object.values(r.opening_statuses).filter((v) => v === "punch").length;
    return {
      id: r.id,
      number: sheetNumber(r.number),
      templateName: r.templateName,
      status: r.status as "signed" | "deemed_accepted",
      area: areaLabel(setup, r.area),
      lockedAt: r.locked_at!,
      signer: r.signer,
      method: r.method,
      punch,
      supersedes: r.supersedes_sheet_id,
      search: [sheetNumber(r.number), r.templateName, r.signer ?? "", ...roomIds.map((id) => roomName.get(id) ?? ""), ...roomIds.map((id) => floorName.get(floorOf.get(id) ?? "") ?? ""), ...marks].join(" ").toLowerCase(),
      shares: shares.filter((x) => x.sheet_id === r.id),
    };
  });
  return <HistoryList jobId={jobId} items={items} />;
}
