"use client";

import { useActionState } from "react";
import { importSetupCsv, setPlanRooms, uploadPlanSheet } from "@/app/(portal)/sign-offs/setup-actions";
import { Button } from "@/components/button";
import type { JobSetup } from "@/lib/signoffs/view";

type Result = { ok: true; message: string } | { ok: false; error: string } | null;

function Msg({ r }: { r: Result }) {
  if (!r) return null;
  return (
    <p role={r.ok ? "status" : "alert"} className={`text-sm ${r.ok ? "text-ink" : "font-medium text-red-400 light:text-red-700"}`}>
      {r.ok ? r.message : r.error}
    </p>
  );
}

function RoomPicker({ setup, checked }: { setup: JobSetup; checked: string[] }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-ink">Rooms shown on this sheet</legend>
      {setup.floors.map((f) => (
        <div key={f.id}>
          <p className="mb-1 text-sm text-mute">{f.name}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {setup.rooms
              .filter((r) => r.floor_id === f.id)
              .sort((a, b) => a.sort - b.sort)
              .map((r) => (
                <label key={r.id} className="flex min-h-11 items-center gap-2 text-sm text-ink">
                  <input type="checkbox" name="rooms" value={r.id} defaultChecked={checked.includes(r.id)} className="size-5 accent-[#ff8200]" />
                  {r.name}
                </label>
              ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

export function JobSetupPanel({ jobId, setup }: { jobId: string; setup: JobSetup }) {
  const [csv, csvAction, csvPending] = useActionState(importSetupCsv.bind(null, jobId), null);
  const [plan, planAction, planPending] = useActionState(uploadPlanSheet.bind(null, jobId), null);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="card space-y-3 p-4 sm:p-5">
        <h2 className="text-[15px] font-semibold text-ink">Openings from a CSV</h2>
        <p className="text-sm text-mute">
          Columns: <code>building, floor, room, mark, type, size, model, noa</code>. The first four are required. Importing again updates rooms and openings by name and mark, so it&apos;s safe to re-run.
        </p>
        <p className="text-sm text-ink">
          Now: {setup.floors.length} areas, {setup.rooms.length} rooms, {setup.openings.length} openings.
        </p>
        <form action={csvAction} className="space-y-3">
          <input type="file" name="file" accept=".csv,text/csv" required className="input" />
          <Button type="submit" size="sm" busy={csvPending} disabled={csvPending}>
            Import CSV
          </Button>
        </form>
        <Msg r={csv} />
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <h2 className="text-[15px] font-semibold text-ink">Upload a plan sheet</h2>
        <p className="text-sm text-mute">The architect&apos;s plan page as a JPEG or PNG. Tick the rooms it shows; a sheet for those rooms then includes it, with tabs when rooms span several sheets.</p>
        <form action={planAction} className="space-y-3">
          <label className="block">
            <span className="text-sm font-medium text-ink">Label</span>
            <input name="label" required className="input mt-1" placeholder="A-101A Floor 1 plan, west half" />
          </label>
          <input type="file" name="file" accept="image/jpeg,image/png" required className="input" />
          {setup.rooms.length > 0 && <RoomPicker setup={setup} checked={[]} />}
          <Button type="submit" size="sm" busy={planPending} disabled={planPending}>
            Upload plan sheet
          </Button>
        </form>
        <Msg r={plan} />
      </section>

      {setup.plans.length > 0 && (
        <section className="space-y-3 lg:col-span-2">
          <h2 className="text-[15px] font-semibold text-ink">Plan sheets ({setup.plans.length})</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {setup.plans.map((p) => (
              <PlanCard key={p.id} jobId={jobId} setup={setup} plan={p} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function PlanCard({ jobId, setup, plan }: { jobId: string; setup: JobSetup; plan: JobSetup["plans"][number] }) {
  const [r, action, pending] = useActionState(setPlanRooms.bind(null, jobId, plan.id), null);
  return (
    <li className="card space-y-3 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={plan.url} alt={`Plan sheet ${plan.label}`} className="max-h-64 w-full rounded-xl bg-white object-contain" />
      <p className="font-semibold text-ink">{plan.label}</p>
      <details>
        <summary className="min-h-11 cursor-pointer content-center text-sm text-mute">Rooms: {plan.roomIds.length}. Change</summary>
        <form action={action} className="mt-2 space-y-3">
          <RoomPicker setup={setup} checked={plan.roomIds} />
          <Button type="submit" size="sm" variant="secondary" busy={pending} disabled={pending}>
            Save rooms
          </Button>
        </form>
      </details>
      <Msg r={r} />
    </li>
  );
}
