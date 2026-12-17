export function SiteFooter() {
  return (
    <footer className="relative border-t border-line px-[max(5vw,16px)] py-7 pb-[max(28px,env(safe-area-inset-bottom))] text-sm text-mute">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <span className="font-semibold text-ink">Division Eight Windows &amp; Doors</span>
        <span>Internal office tools · Staff only</span>
      </div>
    </footer>
  );
}
