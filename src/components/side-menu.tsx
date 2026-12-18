"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { MENU_TOOLS, TOOL_GROUPS, matchesTool, toolForPath } from "@/lib/tools";
import { Button, ButtonLink } from "./button";
import { ToolGlyph, UiIcon } from "./icons";
import { ThemedLogo } from "./logo";
import { Avatar } from "./profile-menu";

/** Element that holds the rest of the page; made inert while the menu is open. */
export const APP_ROOT_ID = "d8-app";

const noop = () => () => {};

/**
 * Three-line menu button + a drawer that slides in from the left: logo and
 * close, search, every page as a full-width button grouped by section, and a
 * pinned profile block. Keys: M toggles, Esc closes, / focuses search, the
 * arrow keys move through the page buttons and Enter opens one. Focus returns
 * to the menu button on close.
 */
export function SideMenu({
  user,
  signOutAction,
}: {
  user: { name: string; role: string };
  signOutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  const current = toolForPath(pathname);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const focusSearchOnOpen = useRef(false);
  const wasOpen = useRef(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  const openMenu = useCallback((focusSearch: boolean) => {
    focusSearchOnOpen.current = focusSearch;
    setQuery("");
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  // Lock the page behind the drawer, and move focus in and back out.
  useEffect(() => {
    const app = document.getElementById(APP_ROOT_ID);
    if (open) {
      wasOpen.current = true;
      if (app) app.inert = true;
      document.body.style.overflow = "hidden";
      const target = focusSearchOnOpen.current
        ? searchRef.current
        : (listRef.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? panelRef.current);
      target?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      if (app) app.inert = false;
      document.body.style.overflow = "";
      buttonRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  // Global shortcuts: M toggles, / opens with search, Esc closes.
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
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, openMenu]);

  // Arrow keys move through the visible page buttons (from the search box too).
  function onListKeys(e: ReactKeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("a[data-menu-item]") ?? []);
    if (items.length === 0) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    let next = 0;
    if (e.key === "End") next = items.length - 1;
    else if (e.key === "ArrowDown") next = i < 0 ? 0 : Math.min(i + 1, items.length - 1);
    else if (e.key === "ArrowUp") next = i <= 0 ? 0 : i - 1;
    if (e.key === "ArrowUp" && i === 0) {
      searchRef.current?.focus();
      return;
    }
    items[next].focus();
  }

  const matches = MENU_TOOLS.filter((t) => matchesTool(t, query));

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
        aria-label="Open menu (M)"
        title="Menu (M)"
        className="icon-btn !border-transparent !bg-transparent hover:!bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
      >
        <UiIcon name="menu" strokeWidth={2} />
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                <motion.div
                  key="scrim"
                  className="fixed inset-0 z-40 bg-[var(--scrim)] backdrop-blur-[6px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  onClick={close}
                  aria-hidden="true"
                />
                <motion.aside
                  key="drawer"
                  id="d8-menu"
                  ref={panelRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Menu"
                  tabIndex={-1}
                  initial={{ x: "-100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-100%" }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="fixed inset-y-0 left-0 z-50 flex w-full flex-col border-r border-line bg-[color-mix(in_srgb,var(--bg)_86%,transparent)] shadow-[30px_0_80px_-30px_rgba(0,0,0,.7)] outline-none backdrop-blur-[22px] backdrop-saturate-[1.4] sm:w-[360px]"
                >
                  {/* Top: logo, close, search */}
                  <div className="flex-none px-4 pt-[max(16px,env(safe-area-inset-top))]">
                    <div className="mb-4 flex h-12 items-center justify-between">
                      <Link href="/" onClick={close} aria-label="Division Eight home" className="flex items-center">
                        <ThemedLogo darkClass="h-8" lightClass="h-6" />
                      </Link>
                      <button type="button" onClick={close} aria-label="Close menu (Esc)" className="icon-btn">
                        <UiIcon name="close" />
                      </button>
                    </div>
                    <form
                      role="search"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (matches[0]) {
                          close();
                          router.push(matches[0].href);
                        }
                      }}
                      className="mb-3 flex h-12 items-center gap-3 rounded-2xl border border-field-line bg-field px-4 transition-[border-color,box-shadow] duration-150 focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(255,130,0,.16)]"
                    >
                      <span className="size-5 flex-none text-mute">
                        <UiIcon name="search" strokeWidth={2} />
                      </span>
                      <input
                        ref={searchRef}
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={onListKeys}
                        placeholder="Search pages…"
                        aria-label="Search the menu"
                        aria-keyshortcuts="/"
                        autoComplete="off"
                        enterKeyHint="go"
                        className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-mute [&::-webkit-search-cancel-button]:hidden"
                      />
                      <kbd className="hidden sm:inline">/</kbd>
                    </form>
                  </div>

                  {/* Every page, grouped */}
                  <nav aria-label="Pages" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
                    <div ref={listRef} onKeyDown={onListKeys}>
                      {TOOL_GROUPS.map((group) => {
                        const tools = matches.filter((t) => t.group === group.heading);
                        if (tools.length === 0) return null;
                        return (
                          <section key={group.heading} aria-labelledby={`menu-${group.heading}`} className="mt-3 first:mt-1">
                            <h2 id={`menu-${group.heading}`} className="mb-1.5 px-1 text-xs font-semibold tracking-wide text-mute uppercase">
                              {group.heading}
                            </h2>
                            <ul className="grid gap-1.5">
                              {tools.map((tool) => {
                                const isCurrent = current?.href === tool.href;
                                return (
                                  <li key={tool.href}>
                                    <Link
                                      href={tool.href}
                                      data-menu-item
                                      onClick={close}
                                      aria-current={isCurrent ? "page" : undefined}
                                      className={`flex min-h-[52px] items-center gap-3 rounded-2xl px-4 text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand [&_svg]:size-5 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-[1.8] ${
                                        isCurrent
                                          ? "bg-brand text-black [&_svg]:stroke-black"
                                          : "text-ink hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] [&_svg]:stroke-brand"
                                      }`}
                                    >
                                      <ToolGlyph icon={tool.icon} />
                                      <span className="min-w-0 flex-1 truncate">{tool.label}</span>
                                      <span className={`size-4 ${isCurrent ? "" : "opacity-60"}`}>
                                        <UiIcon name="chevron" strokeWidth={2.2} />
                                      </span>
                                    </Link>
                                  </li>
                                );
                              })}
                            </ul>
                          </section>
                        );
                      })}
                      {matches.length === 0 && <p className="px-1 py-6 text-center text-mute">No page matches that.</p>}
                    </div>
                  </nav>

                  {/* Pinned profile block */}
                  <div className="flex-none border-t border-line px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
                    <div className="mb-3 flex items-center gap-3">
                      <Avatar name={user.name} size={44} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{user.name}</p>
                        <p className="text-sm text-mute">{user.role}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <ButtonLink href="/account" variant="secondary" size="sm" onClick={close}>
                        Account
                      </ButtonLink>
                      <form action={signOutAction} className="contents">
                        <Button type="submit" variant="ghost" size="sm" className="border border-line">
                          Sign out
                        </Button>
                      </form>
                    </div>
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
