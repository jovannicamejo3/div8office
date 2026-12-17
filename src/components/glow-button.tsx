import Link from "next/link";
import type { ComponentProps } from "react";
import { UiIcon } from "./icons";

type Extra = { busy?: boolean; arrow?: boolean };

/** Glossy orange gradient button. `busy` shows a moving shine and blocks clicks. */
export function GlowButton({ busy, arrow, className, children, ...props }: ComponentProps<"button"> & Extra) {
  return (
    <button
      className={`glow-btn ${className ?? ""}`}
      data-busy={busy ? "true" : undefined}
      aria-busy={busy || undefined}
      {...props}
    >
      {children}
      {arrow && <UiIcon name="arrow" strokeWidth={2.4} />}
    </button>
  );
}

/** Same look, as a link. */
export function GlowLink({ arrow, className, children, ...props }: ComponentProps<typeof Link> & Pick<Extra, "arrow">) {
  return (
    <Link className={`glow-btn ${className ?? ""}`} {...props}>
      {children}
      {arrow && <UiIcon name="arrow" strokeWidth={2.4} />}
    </Link>
  );
}
