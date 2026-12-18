// Every page in the office app, in menu order. This one list drives the
// drawer menu, its search, and the placeholder routes in
// src/app/(portal)/[tool]/page.tsx, so the menu and the routes can't drift apart.
export type ToolIcon =
  | "grid" | "briefcase" | "sign" | "log" | "cam" | "list"
  | "user" | "calc" | "cal" | "chat" | "file" | "pay" | "gear";

export type Tool = {
  slug: string;        // "" for the dashboard
  label: string;
  icon: ToolIcon;
  /** True once the page is built (it has its own route instead of a placeholder). */
  ready?: boolean;
  /** Reached from the profile block, not listed in the drawer. */
  hiddenFromMenu?: boolean;
};

export type ToolGroup = { heading: string; tools: Tool[] };

export const TOOL_GROUPS: ToolGroup[] = [
  {
    heading: "Home",
    tools: [
      { slug: "", label: "Dashboard", icon: "grid", ready: true },
      { slug: "jobs", label: "Jobs / Calendar", icon: "briefcase", ready: true },
    ],
  },
  {
    heading: "Field",
    tools: [
      { slug: "sign-offs", label: "Sign-offs", icon: "sign", ready: true },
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
    tools: [{ slug: "account", label: "Account", icon: "gear", hiddenFromMenu: true }],
  },
];

export type NavTool = Tool & { href: string; group: string };

export const TOOLS: NavTool[] = TOOL_GROUPS.flatMap((g) =>
  g.tools.map((t) => ({ ...t, href: `/${t.slug}`, group: g.heading })),
);

export const MENU_TOOLS = TOOLS.filter((t) => !t.hiddenFromMenu);
export const PLACEHOLDER_TOOLS = TOOLS.filter((t) => !t.ready);

/** The current page for a pathname (a job page counts as Jobs / Calendar). */
export function toolForPath(pathname: string): NavTool | undefined {
  return TOOLS.find((t) => (t.slug === "" ? pathname === "/" : pathname === t.href || pathname.startsWith(`${t.href}/`)));
}

/** Search: any part of the page's name or its group. */
export function matchesTool(tool: NavTool, query: string) {
  const q = query.trim().toLowerCase();
  return !q || tool.label.toLowerCase().includes(q) || tool.group.toLowerCase().includes(q);
}
