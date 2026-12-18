"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import type { PointerEvent } from "react";

/**
 * Frosted glass card (blur 16px, 22px radius, deep shadow, hairline ring) with a
 * soft orange glow that follows the pointer. Its fill is near-opaque so text on
 * it stays readable. It's a motion.div, so it can animate (shake, enter, exit).
 */
export function GlassCard({ className, onPointerMove, children, ...props }: HTMLMotionProps<"div">) {
  function follow(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
    onPointerMove?.(e);
  }
  return (
    <motion.div className={`glass ${className ?? ""}`} onPointerMove={follow} {...props}>
      {children}
    </motion.div>
  );
}
