// Small fields shared by the foreman's Sign step and the GC's signing page.

export function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">GC superintendent name</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} autoComplete="name" className="input mt-1" />
    </label>
  );
}
export function NotesField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">Notes (the GC can add to them)</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} className="input mt-1" />
    </label>
  );
}
export function TermsBox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-6 flex-none accent-[#ff8200]" />
      <span className="text-sm font-medium text-ink">I have read the acceptance and limitation of liability terms on this sheet and agree to them.</span>
    </label>
  );
}
export function Blockers({ list }: { list: string[] }) {
  if (!list.length) return null;
  return (
    <ul className="space-y-1 text-sm text-mute" aria-label="Still needed before signing">
      {list.map((b) => (
        <li key={b}>• {b}</li>
      ))}
    </ul>
  );
}

