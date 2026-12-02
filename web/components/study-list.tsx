"use client";

import Link from "next/link";

import { Stamp } from "@/components/notebook";
import { clock, day, span } from "@/lib/format";
import type { Study } from "@/lib/parse";

/** Studies as the contents page of the notebook: page number, title, primary outcome, stamp. */
export function StudyList({ rows, now, empty }: { rows: Study[]; now: number; empty: string }) {
  if (!rows.length) return <p className="hand text-[18px]">{empty}</p>;
  return (
    <ol className="divide-y divide-dotted divide-ink-3/60 border-y-2 border-ink">
      {rows.map((s) => (
        <li key={s.id}>
          <Link href={`/study/${s.id}`} className="grid grid-cols-[3.2rem_1fr] gap-x-3 gap-y-1 px-1 py-3 text-ink no-underline hover:bg-hl/25 sm:grid-cols-[3.6rem_1fr_auto] sm:items-center">
            <span className="hand text-[22px] leading-none">{s.id}</span>
            <span className="min-w-0">
              <span className="head block text-[16.5px] font-bold">{s.title}</span>
              <span className="block text-[14px] text-ink-2">
                Primary: {s.outcome} · {s.timePoint}
              </span>
              <span className="block text-[12.5px] text-ink-3">
                entered {day(s.registeredAt)} {clock(s.registeredAt)}
                {s.status === "open" && now > 0 && (now < s.closesAt ? ` · window ${span(s.closesAt - now)} left` : " · window ended")}
              </span>
            </span>
            <span className="col-start-2 sm:col-start-3">
              <Stamp status={s.status} size="sm" />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
