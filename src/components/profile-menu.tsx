"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useAmbience } from "./ambience";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="grid flex-none place-items-center rounded-full bg-brand font-semibold text-black"
    >
      {initials(name)}
    </span>
  );
}

/** Avatar button that opens a small menu: Account, Theme, Sign out. */
export function ProfileMenu({ name, role, signOutAction }: { name: string; role: string; signOutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useAmbience();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] focus-visible:outline-none";

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Profile menu for ${name}`}
        className="rounded-full transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-95"
      >
        <Avatar name={name} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label="Profile"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-40 mt-2 w-60 origin-top-right rounded-2xl border border-line bg-panel p-2 shadow-[0_20px_50px_-20px_rgba(0,0,0,.6)]"
          >
            <div className="mb-1 flex items-center gap-3 border-b border-line px-3 pt-1 pb-3">
              <Avatar name={name} size={32} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{name}</p>
                <p className="text-xs text-mute">{role}</p>
              </div>
            </div>
            <Link role="menuitem" href="/account" className={item} onClick={() => setOpen(false)}>
              Account
            </Link>
            <button role="menuitem" type="button" className={item} onClick={toggleTheme}>
              {theme === "light" ? "Dark theme" : "Light theme"}
            </button>
            <form action={signOutAction}>
              <button role="menuitem" type="submit" className={item}>
                Sign out
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
