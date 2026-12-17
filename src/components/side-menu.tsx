"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { TOOLS, matchesTool } from "@/lib/tools";
import { AmbienceButtons, useAmbience } from "./ambience";
import { UiIcon } from "./icons";
import { ThemedLogo } from "./logo";
import { ToolTiles } from "./tool-tiles";

/** Element that holds the rest of the page; made inert while the menu is open. */
export const APP_ROOT_ID = "d8-app";

const noop = () => () => {};

/**
 * Menu button + slide-in glass panel with search and numbered tool tiles.
 * Keys: M toggles, / opens and focuses search, 1-9 jump to a tool while the
 * menu is open, Esc closes. Focus goes back to the Menu button on close.
 */
export function SideMenu({ signOutAction }: { signOutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { toast } = useAmbience();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const focusSearchOnOpen = useRef(false);
  const wasOpen = useRef(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  const openMenu = useCallback((focusSearch: boolean) => {
    focusSearchOnOpen.current = focusSearch;
    setQuery("");
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  // Lock the page behind the panel, and move focus in and back out.
  useEffect(() => {
    const app = document.getElementById(APP_ROOT_ID);
    if (open) {
      wasOpen.current = true;
      if (app) app.inert = true;
      document.body.style.overflow = "hidden";
      const target = focusSearchOnOpen.current ? searchRef.current : panelRef.current;
      target?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      if (app) app.inert = false;
      document.body.style.overflow = "";
      buttonRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  // Global keyboard shortcuts.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && open) {
        e.preventDefault();
        close();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      if (typing) return;

      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        if (open) close();
        else openMenu(false);
      } else if (e.key === "/") {
        e.preventDefault();
        if (open) searchRef.current?.focus();
        else openMenu(true);
      } else if (open && /^[1-9]$/.test(e.key)) {
        const tool = TOOLS.find((t) => t.n === Number(e.key));
        if (tool) {
          e.preventDefault();
          go(tool.href);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, openMenu, go]);

  const matches = TOOLS.filter((t) => matchesTool(t, query));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => openMenu(false)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="d8-menu"
        aria-keyshortcuts="M"
        className="flex h-10 items-center gap-2 rounded-[11px] border border-field-line bg-field px-3 text-sm font-semibold text-ink transition-[transform,border-color] duration-150 hover:border-brand/60 active:scale-95"
      >
        <span className="size-4">
          <UiIcon name="menu" strokeWidth={2} />
        </span>
        Menu
        <kbd className="hidden sm:inline">M</kbd>
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                <motion.div
                  key="scrim"
                  className="fixed inset-0 z-40 bg-[var(--scrim)] backdrop-blur-[4px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  onClick={close}
                  aria-hidden="true"
                />
                <motion.aside
                  key="panel"
                  id="d8-menu"
                  ref={panelRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Office menu"
                  tabIndex={-1}
                  initial={{ x: "-104%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-104%" }}
                  transition={{ duration: 0.45, ease: [0.2, 0.9, 0.2, 1] }}
                  className="fixed inset-y-0 left-0 z-50 w-full max-w-[1080px] overflow-y-auto border-r border-line bg-[linear-gradient(180deg,color-mix(in_srgb,var(--bg)_94%,transparent),color-mix(in_srgb,var(--bg)_86%,#1a0e00))] px-4 pt-[max(28px,env(safe-area-inset-top))] pb-[max(28px,env(safe-area-inset-bottom))] shadow-[30px_0_80px_-30px_rgba(0,0,0,.7)] outline-none backdrop-blur-[22px] backdrop-saturate-[1.4] sm:rounded-r-[28px] sm:px-[clamp(16px,3vw,36px)] light:bg-[linear-gradient(180deg,color-mix(in_srgb,var(--bg)_95%,transparent),color-mix(in_srgb,var(--bg)_90%,#ffe2c2))]"
                >
                  <button type="button" onClick={close} aria-label="Close menu" className="icon-btn absolute top-[max(18px,env(safe-area-inset-top))] right-4 sm:right-5">
                    <UiIcon name="close" />
                  </button>

                  <div className="mb-6 flex flex-col items-center text-center">
                    <ThemedLogo darkClass="h-14" lightClass="h-9" />
                    <p className="mt-3 text-[15px] text-mute">
                      Press <kbd>M</kbd> any time, or type a tool&apos;s number or name
                    </p>
                  </div>

                  <form
                    role="search"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (matches[0]) go(matches[0].href);
                    }}
                    className="mb-7 flex h-14 items-center gap-3 rounded-2xl border border-field-line bg-field px-[18px] transition-[border-color,box-shadow] duration-150 focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(255,130,0,.16)]"
                  >
                    <span className="size-5 text-mute">
                      <UiIcon name="search" strokeWidth={2} />
                    </span>
                    <input
                      ref={searchRef}
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search tools…"
                      aria-label="Search the menu"
                      aria-keyshortcuts="/"
                      autoComplete="off"
                      enterKeyHint="go"
                      className="h-full flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-mute [&::-webkit-search-cancel-button]:hidden"
                    />
                    <kbd className="hidden sm:inline">/</kbd>
                  </form>

                  <ToolTiles query={query} onNavigate={() => setOpen(false)} />
                  {matches.length === 0 && <p className="text-center text-mute">No tool matches that.</p>}

                  <div className="mt-7 flex flex-wrap justify-center gap-2.5 border-t border-line pt-6">
                    <AmbienceButtons size="lg" />
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => toast("Press M for the menu, / to search, numbers to jump")}
                    >
                      Guide
                    </button>
                    <form action={signOutAction}>
                      <button type="submit" className="pill-btn">
                        Sign out
                      </button>
                    </form>
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
