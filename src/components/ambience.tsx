"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, use, useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SkyBackground } from "./sky-background";

type Theme = "dark" | "light";

type Ambience = {
  theme: Theme;
  toggleTheme: () => void;
  storm: boolean;
  toggleStorm: () => void;
  sound: boolean;
  toggleSound: () => void;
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

// ---- ambient rain sound: filtered noise from Web Audio
type Sound = { ctx: AudioContext; gain: GainNode };
function createRain(): Sound {
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1400;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  return { ctx, gain };
}

/** Theme, storm mode, rain sound, toasts, the sky backdrop and Motion settings. */
export function AmbienceProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "dark" as Theme);
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const [storm, setStorm] = useState(false);
  const [sound, setSound] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rain = useRef<Sound | null>(null);

  const toast = useCallback((text: string) => {
    setToastMsg({ id: Date.now(), text });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const setRainLevel = (on: boolean, stormy: boolean) => {
    const r = rain.current;
    if (r) r.gain.gain.setTargetAtTime(on ? (stormy ? 0.22 : 0.08) : 0, r.ctx.currentTime, 0.4);
  };

  const toggleTheme = useCallback(() => {
    const next = readTheme() === "light" ? "dark" : "light";
    document.documentElement.classList.toggle("light", next === "light");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#f6f6f8" : "#0a0c11");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  }, []);

  const toggleStorm = useCallback(() => {
    const next = !storm;
    setStorm(next);
    setRainLevel(sound, next);
    toast(next ? "Storm mode on: rain on the glass" : "Storm mode off");
  }, [storm, sound, toast]);

  const toggleSound = useCallback(async () => {
    try {
      rain.current ??= createRain();
      await rain.current.ctx.resume();
      const next = !sound;
      setSound(next);
      setRainLevel(next, storm);
      toast(next ? "Rain sound on" : "Sound off");
    } catch {
      toast("Sound isn't available here");
    }
  }, [sound, storm, toast]);

  return (
    <AmbienceContext value={{ theme, toggleTheme, storm, toggleStorm, sound, toggleSound, toast }}>
      <MotionConfig reducedMotion="user">
        <SkyBackground storm={storm} theme={theme} still={reduced} />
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
                className="rounded-xl bg-panel px-4 py-2.5 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line),0_12px_30px_-10px_rgba(0,0,0,.5)]"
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

/** The three square toggles: storm, sound, theme. */
export function AmbienceButtons({ size = "md" }: { size?: "md" | "lg" }) {
  const { storm, toggleStorm, sound, toggleSound, toggleTheme, theme } = useAmbience();
  const cls = size === "lg" ? "icon-btn !h-11 !w-11" : "icon-btn";
  return (
    <>
      <button type="button" className={cls} aria-pressed={storm} aria-label="Storm mode" title="Storm mode" onClick={toggleStorm}>
        <svg viewBox="0 0 24 24"><path d="M7 15a5 5 0 1 1 9.6-2H18a3 3 0 0 1 0 6H8" /><path d="M11 20l-1 2M15 20l-1 2" /></svg>
      </button>
      <button type="button" className={cls} aria-pressed={sound} aria-label="Rain sound" title="Rain sound" onClick={toggleSound}>
        <svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16.5 9a4 4 0 0 1 0 6" /></svg>
      </button>
      <button
        type="button"
        className={cls}
        aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
        title="Light or dark"
        onClick={toggleTheme}
      >
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      </button>
    </>
  );
}
