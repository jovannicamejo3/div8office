"use client";

import { useActionState, useState } from "react";
import { JOB_STATUSES, JOB_STATUS_LABELS } from "@/lib/types";
import { addJob, type AddJobState } from "./actions";

export function AddJobForm({ gcNames }: { gcNames: string[] }) {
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
      <button type="button" onClick={() => setOpen(true)} className="btn-primary">
        + Add job
      </button>
    );
  }

  return (
    <form action={action} className="card space-y-4 p-4 sm:p-5">
      <h2 className="text-base font-semibold text-black">New job</h2>
      <label className="block">
        <span className="text-sm font-medium text-black">Job name *</span>
        <input name="name" required autoFocus className="input mt-1" placeholder="Brickell Tower – Phase 2" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-black">Address</span>
        <input
          name="address"
          autoComplete="street-address"
          className="input mt-1"
          placeholder="123 SW 8th St, Miami, FL 33130"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-black">General contractor</span>
          <input name="gc" list="gc-names" autoComplete="off" className="input mt-1" placeholder="Pick or type a new GC" />
          <datalist id="gc-names">
            {gcNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-black">Status</span>
          <select name="status" defaultValue="bidding" className="input mt-1">
            {JOB_STATUSES.map((s) => (
              <option key={s} value={s}>
                {JOB_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save job"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
