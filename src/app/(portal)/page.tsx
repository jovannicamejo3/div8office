import type { Metadata } from "next";
import { Suspense } from "react";
import { ToolTiles } from "@/components/tool-tiles";
import { requireSession } from "@/lib/auth/session";
import { OfficeHours } from "./office-hours";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <div className="mb-7 flex flex-wrap justify-between gap-2 rounded-[14px] border border-line bg-panel px-4 py-3 text-sm text-mute">
        <OfficeHours />
        <span>Closes 5:00 PM</span>
      </div>
      <div className="mb-7 text-center">
        <h1 className="mb-2 text-[clamp(30px,8vw,48px)] leading-[1.05] font-bold text-ink">
          <Suspense fallback="Welcome back">
            <Greeting />
          </Suspense>
        </h1>
        <p className="text-mute">
          Pick a tool, or press <kbd>M</kbd> for the full menu.
        </p>
      </div>
      <ToolTiles tall />
    </>
  );
}

async function Greeting() {
  const { name } = await requireSession();
  return `Welcome back, ${name.split(" ")[0]}`;
}
