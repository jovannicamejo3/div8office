"use client";

import { motion } from "motion/react";

// Re-mounts on every navigation inside the portal, so each page (and the
// dashboard right after sign-in) eases in from a soft blur.
export default function PortalTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      // Starts slightly above and eases down: moving content down first would
      // briefly add scroll height past the footer.
      initial={{ opacity: 0, y: -8, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none", transform: "none" } }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
