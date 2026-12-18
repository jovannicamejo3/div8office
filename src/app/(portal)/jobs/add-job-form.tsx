"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/button";
import { JOB_STATUSES, JOB_STATUS_LABELS } from "@/lib/types";
import { addJob, type AddJobState } from "./actions";

export function AddJobForm({ gcNames, scheduleReady }: { gcNames: string[]; scheduleReady: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AddJobState, FormData>(
    async (prev, formData) => {
      const result = await addJob(prev, formData);
      if (result.ok) setOpen(false);
      return result;
    },
    {},
  );

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>+ Add job</Button>
    );
  }

  return (
    <form action={action} className="card space-y-4 p-4 sm:p-5">
      <h2 className="text-base font-semibold text-ink">New job</h2>
      <label className="block">
        <span className="text-sm font-medium text-ink">Job name *</span>
        <input name="name" required autoFocus className="input mt-1" placeholder="Brickell Tower – Phase 2" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-ink">Address</span>
        <input
          name="address"
          autoComplete="street-address"
          className="input mt-1"
          placeholder="123 SW 8th St, Miami, FL 33130"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-ink">General contractor</span>
          <input name="gc" list="gc-names" autoComplete="off" className="input mt-1" placeholder="Pick or type a new GC" />
          <datalist id="gc-names">
            {gcNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink">Status</span>
          <select name="status" defaultValue="bidding" className="input mt-1">
            {JOB_STATUSES.map((s) => (
              <option key={s} value={s}>
                {JOB_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {scheduleReady && (
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-ink">Start date</span>
            <input name="start_date" type="date" className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">End date</span>
            <input name="end_date" type="date" className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">Crew</span>
            <input name="crew" autoComplete="off" className="input mt-1" placeholder="Install crew A" />
          </label>
        </div>
      )}
      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-400 light:text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" busy={pending}>
          {pending ? "Saving…" : "Save job"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
