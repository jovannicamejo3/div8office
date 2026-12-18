"use client";

import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { GlassCard } from "@/components/glass-card";
import { GlowButton } from "@/components/glow-button";
import { EMPTY_KEY, KeyInput, isKeyComplete, type KeyInputHandle, type KeyParts } from "@/components/key-input";
import { LogoMark } from "@/components/logo";
import { signIn } from "./actions";

const SNAP = [0.2, 0.8, 0.2, 1] as const;

export function SignInCard({ next }: { next?: string }) {
  const [parts, setParts] = useState<KeyParts>(EMPTY_KEY);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [pending, startTransition] = useTransition();
  const keyRef = useRef<KeyInputHandle>(null);
  const card = useAnimationControls();
  const router = useRouter();
  const target = useRef("/");

  function fail(message: string) {
    setError(message);
    card.start({ x: [0, -6, 6, -6, 6, 0], transition: { duration: 0.4 } });
    keyRef.current?.focusIncomplete();
  }

  function submit() {
    if (pending || leaving) return;
    if (!isKeyComplete(parts)) return fail("That key looks incomplete. It has 12 letters or numbers after D8.");
    setError(null);
    startTransition(async () => {
      try {
        const result = await signIn(`D8-${parts.join("-")}`, next);
        if (!result.ok) return fail(result.error);
        target.current = result.next;
        setLeaving(true); // plays the exit animation, then navigates
      } catch {
        fail("Couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <AnimatePresence onExitComplete={() => router.replace(target.current)}>
      {!leaving && (
        <motion.div
          key="gate"
          className="flex w-full flex-col items-center"
          initial={{ opacity: 0, y: -8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -12, scale: 0.97, filter: "blur(6px)" }}
          transition={{ duration: 0.45, ease: SNAP }}
        >
          {/* Glowing app-icon tile with two faint rings */}
          <div className="relative mb-9 grid size-[92px] place-items-center" aria-hidden="true">
            <span className="absolute -inset-[14px] rounded-[30px] border border-brand/20 bg-brand/[0.04]" />
            <span className="absolute -inset-[28px] rounded-[38px] border border-brand/10" />
            <span className="relative grid size-[92px] animate-[d8-float_6s_ease-in-out_infinite] place-items-center rounded-3xl bg-[linear-gradient(160deg,#2a2d38,#12141b)] shadow-[0_18px_42px_-16px_rgba(255,130,0,.55),inset_0_1px_0_rgba(255,255,255,.14),0_0_0_1px_rgba(255,255,255,.06)] light:bg-[linear-gradient(160deg,#fff,#eceef3)]">
              <LogoMark className="h-auto w-[58px]" />
            </span>
          </div>

          <h1 className="mb-3.5 max-w-[14ch] text-center text-[clamp(40px,11vw,76px)] leading-[1.02] font-bold text-ink">
            Welcome back.
          </h1>
          <p className="mb-7 max-w-[46ch] text-center text-[17px] text-mute">
            Enter the access key from your Division Eight email to open the office tools.
          </p>

          <motion.div animate={card} className="w-full max-w-[460px]">
            <GlassCard className="p-5 sm:p-[22px]">
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <p id="key-label" className="mb-2 text-[13px] font-semibold text-ink">
                  Your key
                </p>
                <KeyInput
                  ref={keyRef}
                  value={parts}
                  onChange={(p) => {
                    setParts(p);
                    if (error) setError(null);
                  }}
                  labelledBy="key-label"
                  invalid={!!error}
                />
                <p className="mt-2 mb-4 text-[13px] text-mute">You can paste the whole key into the first box.</p>
                <div aria-live="assertive">
                  {error && (
                    <p role="alert" className="mb-4 rounded-xl border border-red-400/50 bg-red-500/10 px-3 py-2.5 text-sm font-medium text-red-200 light:border-red-600/40 light:bg-red-50 light:text-red-800">
                      {error}
                    </p>
                  )}
                </div>
                <GlowButton type="submit" busy={pending} arrow className="w-full">
                  {pending ? "Checking…" : "Sign in"}
                </GlowButton>
              </form>
            </GlassCard>
          </motion.div>

          <p className="mt-4 text-center text-[13px] text-mute">No key, or lost it? Ask the office manager to send a new one.</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
