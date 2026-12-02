"use client";

import Link from "next/link";

import { CreditBox } from "@/components/credit-box";
import { useAfterTx, useChainNow, useRead } from "@/components/hooks";
import { Entry, EntryTitle, PageHead, ReadNote } from "@/components/notebook";
import { StudyList } from "@/components/study-list";
import { useWallet } from "@/components/wallet";
import { newest, readReadingsBy, readStudiesOf } from "@/lib/chain";
import { clock, day, short } from "@/lib/format";
import { OUTCOME_WORD } from "@/lib/words";

export function MineView() {
  const w = useWallet();
  const now = useChainNow();
  const studies = useRead(() => newest((o, l) => readStudiesOf(w.address, o, l, { fresh: true })), [w.address], { enabled: !!w.address });
  const readings = useRead(() => newest((o, l) => readReadingsBy(w.address, o, l, { fresh: true })), [w.address], { enabled: !!w.address });
  useAfterTx(studies.refresh);
  useAfterTx(readings.refresh);
  return (
    <>
      <PageHead title="My notebook" kicker={w.address ? <>The studies you preregistered and the pages you asked the network to read, for <span className="mono">{short(w.address)}</span>.</> : "Connect a wallet to see your studies, your readings and your credit."} page="mine" date={w.address ? short(w.address) : "—"} />
      <Entry margin={<>Credit</>}>
        <EntryTitle>Your credit</EntryTitle>
        <CreditBox />
      </Entry>
      {w.address && (
        <>
          <Entry margin={<>As researcher</>}>
            <EntryTitle>Studies you preregistered</EntryTitle>
            <ReadNote loading={studies.loading} error={studies.error} retry={studies.retry} what="your studies" />
            {studies.data && (
              <StudyList rows={[...studies.data.rows].reverse()} now={now} empty="None yet. New entry preregisters one." />
            )}
            {studies.data && studies.data.total > studies.data.rows.length && <p className="mt-2 text-[13.5px] text-ink-2">The newest {studies.data.rows.length} of {studies.data.total}.</p>}
          </Entry>
          <Entry margin={<>As checker</>}>
            <EntryTitle>Readings you asked for</EntryTitle>
            <p className="mb-2 text-[14.5px] text-ink-2">Your challenges and self-reports. Appeals are listed on each study&apos;s page.</p>
            <ReadNote loading={readings.loading} error={readings.error} retry={readings.retry} what="your readings" />
            {readings.data && readings.data.rows.length === 0 && <p className="hand text-[18px]">None yet.</p>}
            {readings.data && readings.data.rows.length > 0 && (
              <ol className="divide-y divide-dotted divide-ink-3/60 border-y-2 border-ink">
                {[...readings.data.rows].reverse().map((r) => (
                  <li key={r.id}>
                    <Link href={`/study/${r.study}`} className="grid grid-cols-[3.2rem_1fr] gap-x-3 px-1 py-2.5 text-ink no-underline hover:bg-hl/25 sm:grid-cols-[3.6rem_1fr_auto] sm:items-center">
                      <span className="hand text-[20px]">{r.id}</span>
                      <span className="min-w-0">
                        <span className="head block font-bold">
                          {r.study} · {r.kind === "challenge" ? "challenge" : "self-report"}
                        </span>
                        <span className="mono block truncate text-[12.5px] text-ink-2">{r.url.split("/").slice(-1)[0]}</span>
                        <span className="block text-[12.5px] text-ink-3">
                          {day(r.at)} {clock(r.at)}
                        </span>
                      </span>
                      <span className="col-start-2 sm:col-start-3">
                        <span className="mono mr-2 text-[16px]">{r.mask}</span>
                        <span className="head font-bold uppercase">{OUTCOME_WORD[r.final || r.outcome]}</span>
                        {r.state === "pending" && <span className="hand ml-2 text-wait">pending</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Entry>
        </>
      )}
    </>
  );
}
