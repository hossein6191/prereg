// The pieces of a notebook page: the printed page header, a dated entry with its margin, a pencil note, the
// rubber stamp, the five-line observation box every wait gets, and the three states of a chain read.

import * as React from "react";

import { cx } from "@/lib/cx";
import type { Guide } from "@/lib/guide";
import type { StudyStatus } from "@/lib/parse";
import { STAMP } from "@/lib/words";

/** The printed boxes at the top of a page: what the page is about, and its number. */
export function PageHead({ title, kicker, page, date }: { title: React.ReactNode; kicker?: React.ReactNode; page?: string; date?: string }) {
  return (
    <header className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] gap-0 border-b-2 border-ink pb-0">
      <div className="pagebox border-r-0 border-b-0 px-3 py-2">
        <div className="pagebox-label">Title</div>
        <h1 className="mt-0.5 text-[26px] font-bold sm:text-[32px]">{title}</h1>
        {kicker && <p className="mt-1 text-[15px] text-ink-2">{kicker}</p>}
      </div>
      <div className="flex flex-col">
        <div className="pagebox border-b-0 px-3 py-2">
          <div className="pagebox-label">Page</div>
          <div className="hand text-[22px] text-ink">{page || "—"}</div>
        </div>
        <div className="pagebox flex-1 border-b-0 px-3 py-2">
          <div className="pagebox-label">Date</div>
          <div className="hand text-[17px] text-ink">{date || "—"}</div>
        </div>
      </div>
    </header>
  );
}

/** A dated entry: the margin (date, a number) on the left on wide screens, above on narrow ones. */
export function Entry({ margin, id, children, className }: { margin?: React.ReactNode; id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cx("grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 py-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]", className)}>
      <div className="hand text-[17px] leading-tight text-pencil sm:border-r-2 sm:border-dotted sm:border-ink-3/40 sm:pr-3 sm:text-right">{margin}</div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function EntryTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cx("mb-2 text-[21px] font-bold sm:text-[23px]", className)}>{children}</h2>;
}

export function MarginNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx("margin-note", className)}>{children}</p>;
}

export function Stamp({ status, size = "md", className }: { status: StudyStatus; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = STAMP[status];
  return (
    <span className={cx("stamp", `stamp-${s.ink}`, size === "sm" ? "text-[12px]" : size === "lg" ? "text-[26px] sm:text-[30px]" : "text-[17px]", className)} aria-label={`Status: ${s.text}`}>
      <span>{s.text}</span>
      {size !== "sm" && <span className="stamp-sub">{s.sub}</span>}
    </span>
  );
}

const ROWS: [keyof Guide, string][] = [
  ["now", "What is happening"],
  ["time", "How long"],
  ["need", "Do you need to act"],
  ["leave", "Can you leave"],
  ["money", "Where your money is"],
];

/** The observation box: the same five lines at every wait on the site. */
export function GuideBox({ guide, title = "Observation", className }: { guide: Guide; title?: string; className?: string }) {
  return (
    <div className={cx("slip px-4 py-3", className)} role="status">
      <div className="form-label mb-1.5 flex items-center gap-2">
        <span aria-hidden="true" className="inline-block size-2 rounded-full bg-wait" />
        {title}
      </div>
      <dl className="grid gap-x-4 gap-y-1.5 text-[14.5px] sm:grid-cols-[10.5rem_1fr]">
        {ROWS.map(([k, label]) => (
          <React.Fragment key={k}>
            <dt className="head text-[12.5px] font-bold text-ink-2 uppercase sm:pt-0.5">{label}</dt>
            <dd className="text-ink">{guide[k]}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
}

/**
 * "Reading the register…". A failed read is never "no data": the note says Studio is busy and reads
 * again by itself every 10 s, so a visitor never has to press anything to get the page back.
 */
export function ReadNote({ loading, error, retry, what = "the register" }: { loading: boolean; error: string; retry: () => void; what?: string }) {
  const again = React.useRef(retry);
  React.useEffect(() => {
    again.current = retry;
  });
  React.useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => again.current(), 10_000);
    return () => clearTimeout(t);
  }, [error]);
  if (error)
    return (
      <p className="hand animate-pulse text-[18px]" role="status">
        Studio is busy; reading {what} again in a few seconds. Nothing is lost, and you do not need to do anything.
      </p>
    );
  if (loading) return <p className="hand animate-pulse text-[18px]">Reading {what} from the chain…</p>;
  return null;
}

/** A labelled value written onto a printed line. */
export function Line({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="form-label">{label}</div>
      <div className={cx("filled mt-0.5 break-words text-[16px]", mono && "mono text-[13.5px] break-all")}>{children}</div>
    </div>
  );
}

/** Tally marks: groups of four strokes crossed by a fifth, for the small counts on the front page. */
export function Tally({ n }: { n: number }) {
  if (n > 30) return <span className="tally text-[26px]">{n}</span>;
  const groups = Math.floor(n / 5);
  const rest = n % 5;
  return (
    <span className="tally inline-flex flex-wrap items-center gap-1.5 text-[22px]" aria-label={String(n)}>
      {Array.from({ length: groups }, (_, i) => (
        <span key={i} className="relative inline-block" aria-hidden="true">
          ||||
          <span className="absolute top-1/2 left-[-3px] h-[2px] w-[calc(100%+6px)] -rotate-[20deg] bg-ink" />
        </span>
      ))}
      {rest > 0 && <span aria-hidden="true">{"|".repeat(rest)}</span>}
      {n === 0 && <span aria-hidden="true">0</span>}
    </span>
  );
}
