import type { ReactNode } from "react";
import { ThemedLogo } from "@/components/logo";

/** Frame for the public GC pages (signing and view-only links): logo, no portal menu. */
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 mx-auto w-full max-w-[1400px] flex-1 px-4 pt-5 pb-12 sm:px-6">
      <header className="mb-6 flex items-center justify-between gap-3">
        <ThemedLogo darkClass="h-8 w-auto" lightClass="h-8 w-auto" />
        <span className="text-sm text-mute">Sign-off sheet</span>
      </header>
      <main>{children}</main>
    </div>
  );
}
