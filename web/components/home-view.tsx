"use client";

import * as React from "react";
import Link from "next/link";

import { useAfterTx, useRead } from "@/components/hooks";
import { Entry, EntryTitle, MarginNote, PageHead, ReadNote, Stamp, Tally } from "@/components/notebook";
import { TryGuide } from "@/components/try-guide";
import { readStats } from "@/lib/chain";
import { gen } from "@/lib/format";

export function HomeView() {
  const stats = useRead(() => readStats({ fresh: true }), []);
  useAfterTx(stats.refresh);
  const s = stats.data;
  return (
    <>
      <PageHead title="Did the paper report the outcome it promised?" kicker="A register of primary outcomes, written down before the data, with a bond on each. The network reads the results page and says whether the promise was kept." page="1" date="front page" />

      <Entry margin={<>Try it<br />step by step</>} id="demo">
        <EntryTitle>Try it in six steps</EntryTitle>
        <p className="mb-3 max-w-[62ch] text-[15.5px]">
          You play a checker who catches a study that switched its outcome, and you are paid its bond. One wallet, test GEN only, about 20 minutes, most of it waiting. Each step ticks itself off; do the one marked <em>you are here</em>.
        </p>
        <TryGuide />
      </Entry>

      <Entry margin={<>The problem</>}>
        <EntryTitle>Outcome switching</EntryTitle>
        <p className="max-w-[62ch] text-[16.5px]">
          A trial registers one primary outcome. The data come in, and the paper leads with another: a secondary measure that happened to reach significance, the same measure at a different time point, or a new outcome nobody registered. The registered one moves to a supplementary table, or disappears.
        </p>
        <p className="mt-3 max-w-[62ch] text-[16.5px]">
          Audits of published trials keep finding it. Registries exist partly to catch it, but a registration is only a record. Comparing it with the paper is manual, slow and unpaid, and nothing happens to the researchers when nobody checks.
        </p>
        <MarginNote className="mt-3">A registration with nothing at stake is just a note to self.</MarginNote>
      </Entry>

      <Entry margin={<>The method<br />in one minute</>}>
        <EntryTitle>Four steps, one consensus round</EntryTitle>
        <ol className="max-w-[66ch] list-decimal space-y-2 pl-5 text-[16px]">
          <li>
            <strong>Preregister.</strong> Before collecting data, a researcher enters the primary outcome, how it is measured, the comparison and the time point, names where the results will be published, and holds a <span className="hl">bond</span> from its credit. The time on chain proves it came first.
          </li>
          <li>
            <strong>Publish, then read.</strong> Once the results are out, anyone may <em>challenge</em> with the results page, staking a quarter of the bond. Or the researcher <em>self-reports</em> the page to earn the mark early.
          </li>
          <li>
            <strong>The validators read the page themselves.</strong> Each one fetches it, keeps the text a reader sees, hashes it, and asks two questions, each in both orders: is the registered outcome still the primary one, and is another outcome presented as primary instead? The answers become two letters.
          </li>
          <li>
            <strong>The money follows the letters.</strong> After a 15-minute window for one appeal by the side it went against, the reading settles.
          </li>
        </ol>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {(
            [
              ["RN", "verified", "Faithful: the bond comes back, and a checker's stake goes to the researcher."],
              ["DS", "switched", "Switched: the whole bond goes to the checker."],
              ["DN", "demoted", "Demoted, with nothing in its place: half the bond goes to the checker."],
            ] as const
          ).map(([mask, status, line]) => (
            <div key={mask} className="slip flex flex-col items-start gap-2 px-3 py-3">
              <span className="mono text-[26px] font-medium tracking-[0.2em]">{mask}</span>
              <Stamp status={status} size="sm" />
              <p className="text-[14px]">{line}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[14.5px] text-ink-2">
          Any other mask is <strong>unclear</strong>: every stake comes back and the study stays open. A page whose text was already read is a <strong>repeat</strong>. <Link className="link" href="/how">The contract&apos;s own words</Link>.
        </p>
      </Entry>

      <Entry margin={<>Live, from<br />stats()</>}>
        <EntryTitle>The register so far</EntryTitle>
        <ReadNote loading={stats.loading} error={stats.error} retry={stats.retry} />
        {s && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {(
              [
                ["Studies", s.studies],
                ["Verified", s.verified],
                ["Switched", s.switched],
                ["Demoted", s.demoted],
                ["Lapsed", s.lapsed],
                ["Readings", s.readings],
                ["Unclear", s.unclear],
                ["Appeals", s.appeals],
              ] as const
            ).map(([label, n]) => (
              <div key={label} className="border-b border-dotted border-ink-3/60 pb-1">
                <dt className="form-label">{label}</dt>
                <dd className="flex items-baseline gap-2">
                  <Tally n={n} />
                  <span className="mono text-[13px] text-ink-3">{n}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        {s && (
          <p className="mt-3 text-[14px] text-ink-2">
            Held in bonds and stakes now: <span className="mono">{gen(s.held)}</span>. Free credit: <span className="mono">{gen(s.credit)}</span>. The register holds exactly <span className="mono">{gen(s.balanceOwed)}</span>, the two together.
          </p>
        )}
      </Entry>

    </>
  );
}
