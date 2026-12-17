// The office tools, in menu order. Numbers come from this order and are the
// keyboard shortcuts in the side menu (1-9) and the badges on each tile.
export type ToolIcon =
  | "grid" | "bell" | "briefcase" | "sign" | "log" | "cam" | "list"
  | "user" | "calc" | "cal" | "chat" | "file" | "pay" | "gear";

export type Tool = {
  slug: string;        // "" for the dashboard
  label: string;
  icon: ToolIcon;
  ready?: boolean;     // true once the tool has a real page
};

export type ToolGroup = { heading: string; tools: Tool[] };

export const TOOL_GROUPS: ToolGroup[] = [
  {
    heading: "Home",
    tools: [
      { slug: "", label: "Dashboard", icon: "grid", ready: true },
      { slug: "news", label: "Office news", icon: "bell" },
    ],
  },
  {
    heading: "Field",
    tools: [
      { slug: "jobs", label: "Jobs", icon: "briefcase", ready: true },
      { slug: "sign-offs", label: "Sign-offs", icon: "sign" },
      { slug: "daily-logs", label: "Daily logs", icon: "log" },
      { slug: "job-photos", label: "Job photos", icon: "cam" },
      { slug: "punch-lists", label: "Punch lists", icon: "list" },
    ],
  },
  {
    heading: "Sales",
    tools: [
      { slug: "leads", label: "Leads", icon: "user" },
      { slug: "estimate", label: "Estimate calculator", icon: "calc" },
      { slug: "site-visits", label: "Site visits", icon: "cal" },
    ],
  },
  {
    heading: "Office",
    tools: [
      { slug: "job-chats", label: "Job chats", icon: "chat" },
      { slug: "documents", label: "Documents", icon: "file" },
      { slug: "adp-sheets", label: "ADP sign-off sheets", icon: "pay" },
    ],
  },
  {
    heading: "You",
    tools: [{ slug: "account", label: "Account", icon: "gear" }],
  },
];

export type NumberedTool = Tool & { n: number; href: string };

export const TOOLS: NumberedTool[] = TOOL_GROUPS.flatMap((g) => g.tools).map((t, i) => ({
  ...t,
  n: i + 1,
  href: `/${t.slug}`,
}));

export const PLACEHOLDER_TOOLS = TOOLS.filter((t) => !t.ready);

export function toolByHref(href: string) {
  return TOOLS.find((t) => t.href === href);
}

/** Search: by name (any part) or by the tile's number. */
export function matchesTool(tool: NumberedTool, query: string) {
  const q = query.trim().toLowerCase();
  return !q || tool.label.toLowerCase().includes(q) || String(tool.n) === q;
}
