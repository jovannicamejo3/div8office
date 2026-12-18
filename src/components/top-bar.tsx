import Link from "next/link";
import type { ReactNode } from "react";
import { AmbienceButtons } from "./ambience";
import { ThemedLogo } from "./logo";

/** Sticky frosted bar: optional Menu button, the logo, and the ambience toggles. */
export function TopBar({ menu, homeHref = "/" }: { menu?: ReactNode; homeHref?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--bg)_60%,transparent)] pt-[env(safe-area-inset-top)] backdrop-blur-[14px]">
      <div className="flex h-16 items-center justify-between gap-3 px-[max(4vw,16px)]">
        <div className="flex min-w-0 items-center gap-3">
          {menu}
          <Link href={homeHref} aria-label="Division Eight home" className="flex items-center">
            <ThemedLogo darkClass="h-8 text-[32px]" lightClass="h-6 sm:h-7" priority />
          </Link>
        </div>
        <div className={`flex items-center gap-1.5 ${menu ? "[&>button:not(:last-child)]:max-sm:hidden" : ""}`}>
          <AmbienceButtons />
        </div>
      </div>
    </header>
  );
}
