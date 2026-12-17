"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOOL_GROUPS, TOOLS, matchesTool, type NumberedTool } from "@/lib/tools";
import { ToolGlyph } from "./icons";

/**
 * The office tools as numbered tiles in grouped columns. Used by the side menu
 * (filtered by its search) and as the launcher on the dashboard.
 */
export function ToolTiles({
  query = "",
  onNavigate,
  tall,
}: {
  query?: string;
  onNavigate?: (tool: NumberedTool) => void;
  tall?: boolean;
}) {
  const pathname = usePathname();
  const byLabel = new Map(TOOLS.map((t) => [t.label, t]));

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-x-4 gap-y-6">
      {TOOL_GROUPS.map((group) => {
        const tools = group.tools.map((t) => byLabel.get(t.label)!).filter((t) => matchesTool(t, query));
        if (tools.length === 0) return null;
        return (
          <section key={group.heading} aria-labelledby={`grp-${group.heading}`}>
            <h2 id={`grp-${group.heading}`} className="mb-3 text-center text-[13px] font-semibold tracking-normal text-mute">
              {group.heading}
            </h2>
            <ul className="grid gap-3">
              {tools.map((tool) => (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    onClick={() => onNavigate?.(tool)}
                    aria-current={pathname === tool.href ? "page" : undefined}
                    aria-keyshortcuts={tool.n <= 9 ? String(tool.n) : undefined}
                    className={`tool-tile ${tall ? "min-h-[72px]" : ""}`}
                  >
                    <ToolGlyph icon={tool.icon} />
                    <span className="flex-1">{tool.label}</span>
                    <kbd className="min-w-7 text-center">{tool.n}</kbd>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
