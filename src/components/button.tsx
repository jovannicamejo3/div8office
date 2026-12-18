import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/**
 * Division Eight's buttons, matching div8windowsanddoors.com: square corners,
 * 0.15s transitions.
 * - primary: solid orange #FF8200, black text, soft orange glow; lifts on hover, pushes down on press
 * - secondary: transparent with a 1px white border (dark border in the light theme)
 * - ghost: no border, for low-emphasis actions
 * Styles live in globals.css (.btn, .btn-primary, .btn-secondary, .btn-ghost).
 */
export type ButtonVariant = "primary" | "secondary" | "ghost";

type Common = {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  /** Shows a trailing arrow that nudges right on hover. */
  arrow?: boolean;
  icon?: ReactNode;
};

function classes(variant: ButtonVariant, size: "md" | "sm", className?: string) {
  return `btn btn-${variant} ${size === "sm" ? "btn-sm" : ""} ${className ?? ""}`;
}

function Arrow() {
  return (
    <svg data-arrow viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  arrow,
  icon,
  busy,
  className,
  children,
  type = "button",
  ...props
}: ComponentProps<"button"> & Common & { busy?: boolean }) {
  return (
    <button
      type={type}
      className={classes(variant, size, className)}
      data-busy={busy ? "true" : undefined}
      aria-busy={busy || undefined}
      {...props}
    >
      {icon}
      {children}
      {arrow && <Arrow />}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  arrow,
  icon,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & Common) {
  return (
    <Link className={classes(variant, size, className)} {...props}>
      {icon}
      {children}
      {arrow && <Arrow />}
    </Link>
  );
}
