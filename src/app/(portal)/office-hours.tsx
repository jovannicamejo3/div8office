"use client";

import { useSyncExternalStore } from "react";

// Office hours in Miami (8:00 AM to 5:00 PM, Eastern), shown in the bar on the dashboard.
const TZ = "America/New_York";

function subscribe(cb: () => void) {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
}

function status() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value);
  const m = Number(parts.find((p) => p.type === "minute")?.value);
  if (h < 8 || h >= 17) return "Outside office hours";
  const mins = (h - 8) * 60 + m;
  return `Open · ${Math.floor(mins / 60)}h ${mins % 60}m into the day`;
}

export function OfficeHours() {
  const text = useSyncExternalStore(subscribe, status, () => "Office hours 8:00 AM to 5:00 PM");
  return (
    <span>
      <b className="mr-1.5 font-semibold text-brand light:text-[#a34f00]">Office</b>
      <strong className="font-medium text-ink">{text}</strong>
    </span>
  );
}
