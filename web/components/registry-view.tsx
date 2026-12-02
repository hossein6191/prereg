"use client";

import * as React from "react";

import { Button } from "@/components/button";
import { useAfterTx, useChainNow, useRead } from "@/components/hooks";
import { Entry, EntryTitle, PageHead, ReadNote } from "@/components/notebook";
import { StudyList } from "@/components/study-list";
import { PAGE, readStudies } from "@/lib/chain";
import type { StudyStatus } from "@/lib/parse";

const FILTERS: { key: "" | StudyStatus | "flagged"; label: string }[] = [
  { key: "", label: "All" },
  { key: "open", label: "Open" },
  { key: "pending", label: "In appeal window" },
  { key: "verified", label: "Verified" },
  { key: "flagged", label: "Flagged" },
  { key: "lapsed", label: "Lapsed" },
];

export function RegistryView() {
  const now = useChainNow();
  const [page, setPage] = React.useState(0);
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["key"]>("");
  const head = useRead(() => readStudies(0, 1, { fresh: true }), []);
  const total = head.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  // page 0 is the newest: the last PAGE studies
  const end = total - page * PAGE;
  const start = Math.max(0, end - PAGE);
  const list = useRead(() => readStudies(start, end - start, { fresh: true }), [start, end], { enabled: total > 0 });
  useAfterTx(list.refresh);
  const rows = [...(list.data?.rows ?? [])].reverse().filter((s) => !filter || (filter === "flagged" ? s.status === "switched" || s.status === "demoted" : s.status === filter));
  return (
    <>
      <PageHead title="The register" kicker="Every preregistration on chain, newest first. Each one is a page of the notebook." page={`${total || "…"} entries`} date="contents" />
      <Entry margin={<>Contents</>}>
        <EntryTitle>Studies</EntryTitle>
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className="pencil-btn text-[13px]" aria-pressed={filter === f.key} style={filter === f.key ? { background: "var(--color-hl)" } : undefined} onClick={() => setFilter(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
        <ReadNote loading={head.loading || list.loading} error={head.error || list.error} retry={() => (head.error ? head.retry() : list.retry())} what="the studies" />
        {head.data && (total === 0 ? <p className="hand text-[18px]">No study has been preregistered yet.</p> : list.data && <StudyList rows={rows} now={now} empty="No study on this page matches." />)}
        {pages > 1 && (
          <div className="mt-4 flex items-center gap-3">
            <Button size="sm" variant="plain" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Newer
            </Button>
            <span className="hand text-[17px]">
              page {page + 1} of {pages}
            </span>
            <Button size="sm" variant="plain" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
              Older
            </Button>
          </div>
        )}
      </Entry>
    </>
  );
}
