"use client";

import { motion } from "motion/react";
import { useId } from "react";

/**
 * Segmented toggle with a sliding pill (0.35s with a slight overshoot).
 * Renders as a tab list; arrow keys move between options.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: "md" | "sm";
}) {
  const id = useId();
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex rounded-2xl border border-line bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] p-1"
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const i = options.findIndex((o) => o.value === value);
        const next = options[(i + (e.key === "ArrowRight" ? 1 : options.length - 1)) % options.length];
        onChange(next.value);
        (e.currentTarget.querySelector(`[data-value="${next.value}"]`) as HTMLElement | null)?.focus();
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            data-value={o.value}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`relative rounded-xl font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
              size === "sm" ? "px-3 py-1.5 text-[13px]" : "px-4 py-2 text-sm"
            } ${active ? "text-black" : "text-mute hover:text-ink"}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-xl bg-brand"
                transition={{ type: "spring", duration: 0.35, bounce: 0.25 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
