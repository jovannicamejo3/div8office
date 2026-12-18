"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, use, useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SkyBackground } from "./sky-background";

type Theme = "dark" | "light";

type Ambience = {
  theme: Theme;
  toggleTheme: () => void;
  toast: (message: string) => void;
};

const AmbienceContext = createContext<Ambience | null>(null);

export function useAmbience() {
  const value = use(AmbienceContext);
  if (!value) throw new Error("useAmbience must be used inside <AmbienceProvider>");
  return value;
}

// ---- theme: a class on <html>, set before paint by the inline script in layout.tsx
const THEME_KEY = "d8-theme";
function subscribeTheme(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}
const readTheme = (): Theme => (document.documentElement.classList.contains("light") ? "light" : "dark");

// ---- reduced motion
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const readReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Theme, toasts, the night-sky backdrop and Motion's reduced-motion setting. */
export function AmbienceProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "dark" as Theme);
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const [toastMsg, setToastMsg] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((text: string) => {
    setToastMsg({ id: Date.now(), text });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const toggleTheme = useCallback(() => {
    const next = readTheme() === "light" ? "dark" : "light";
    document.documentElement.classList.toggle("light", next === "light");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#f6f6f8" : "#0a0c11");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  }, []);

  return (
    <AmbienceContext value={{ theme, toggleTheme, toast }}>
      <MotionConfig reducedMotion="user">
        <SkyBackground theme={theme} still={reduced} />
        {children}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <AnimatePresence>
            {toastMsg && (
              <motion.div
                key={toastMsg.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className="rounded-2xl bg-panel px-4 py-2.5 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line),0_12px_30px_-10px_rgba(0,0,0,.5)]"
              >
                {toastMsg.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </AmbienceContext>
  );
}

/** A square light/dark toggle (used on the sign-in screen, which has no profile menu). */
export function ThemeToggleButton() {
  const { theme, toggleTheme } = useAmbience();
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
      title="Light or dark"
      onClick={toggleTheme}
    >
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    </button>
  );
}
