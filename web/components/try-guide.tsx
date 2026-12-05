"use client";

// The front page's step-by-step guide: six numbered steps that tick themselves off from the chain, with the
// one thing to press for the current step right inside it. A visitor never has to work out what comes next.

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/button";
import { CreditBox, useCredit } from "@/components/credit-box";
import { DemoPanel, useDemo } from "@/components/demo-panel";
import { usePoll, useRead } from "@/components/hooks";
import { useWallet } from "@/components/wallet";
import { newest, readReadingsBy, readStudy } from "@/lib/chain";
import { STUDY } from "@/lib/demo-script";
import { cx } from "@/lib/cx";
import type { Reading, Study } from "@/lib/parse";

const GEN = 10n ** 18n;
const ENOUGH_GEN = 2n * GEN;
const ENOUGH_CREDIT = GEN / 4n;

/** This wallet's newest challenge on a demo study B, with that study, or null. */
async function myStudyB(address: string): Promise<{ reading: Reading; study: Study } | null> {
  const page = await newest((o, l) => readReadingsBy(address, o, l), 5);
  for (const reading of [...page.rows].reverse()) {
    const study = await readStudy(reading.study);
    if (study && study.title === STUDY.B[0]) return { reading, study };
  }
  return null;
}

type Step = { title: string; done: boolean; body: React.ReactNode; doneNote?: React.ReactNode };

export function TryGuide() {
  const w = useWallet();
  const credit = useCredit(w.address);
  const demo = useDemo();
  const bId = demo.data?.set.complete ? (demo.data.set.ids.B ?? "") : "";
  const freshB = useRead(() => readStudy(bId, { fresh: true }), [bId], { enabled: !!bId });
  const mine = useRead(() => myStudyB(w.address), [w.address], { enabled: !!w.address });
  const [funding, setFunding] = React.useState(false);
  const refresh = () => {
    void demo.refresh();
    void freshB.refresh();
    void mine.refresh();
  };
  usePoll(refresh, 20_000, true);

  const my = mine.data;
  const bOpen = !!freshB.data && freshB.data.status === "open" && freshB.data.takingReadings;
  const target = my ? my.study.id : bOpen ? bId : "";
  const settled = !!my && my.reading.state === "settled";

  const steps: Step[] = [
    {
      title: "Connect a wallet on GenLayer Studio",
      done: !!w.address && w.onStudio,
      body: !w.address ? (
        <Button onClick={() => void w.connect()} disabled={w.connecting}>
          {w.connecting ? "Connecting…" : "Connect wallet"}
        </Button>
      ) : (
        <Button onClick={() => void w.switchToStudio()}>Switch to Studio (chain 61999)</Button>
      ),
      doneNote: "Connected on Studio.",
    },
    {
      title: "Get free test GEN",
      done: w.balanceAtto >= ENOUGH_GEN,
      body: (
        <>
          <Button
            disabled={funding}
            onClick={async () => {
              setFunding(true);
              try {
                await w.getTestGen();
              } finally {
                setFunding(false);
              }
            }}
          >
            {funding ? "Asking the faucet… (up to a minute)" : "Get 10 test GEN"}
          </Button>
          <p className="mt-2 text-[14px] text-ink-2">Free Studio test tokens, not real money. Nothing to sign.</p>
        </>
      ),
      doneNote: "Your wallet has test GEN.",
    },
    {
      title: "Put 1.5 GEN on the register as credit",
      done: (credit.data ?? 0n) >= ENOUGH_CREDIT || !!my,
      body: (
        <>
          <p className="mb-2 text-[14.5px]">A challenge stakes 0.25 GEN from this credit. Press Deposit and approve it in your wallet.</p>
          <CreditBox compact />
        </>
      ),
      doneNote: "You have credit for a challenge.",
    },
    {
      title: "Get a fresh demo study B",
      done: !!target,
      body: (
        <>
          <p className="mb-3 text-[14.5px]">
            Every visitor needs an unused study B, so the site&apos;s demo lab writes a fresh set for you. Press the button below and keep this page open for about 3 minutes. You sign nothing here; this step ticks itself off when study B is ready.
          </p>
          <DemoPanel />
        </>
      ),
      doneNote: target ? (
        <>
          Study B is <strong>{target}</strong>.
        </>
      ) : null,
    },
    {
      title: "Challenge study B with the tutoring report",
      done: !!my,
      body: target ? (
        <>
          <p className="mb-3 text-[14.5px]">
            On the study page, find <strong>Challenge with a demonstration page</strong> and press <strong>Challenge with this page</strong> next to the tutoring report. Approve it in your wallet. The network reads the page in 1 to 3 minutes and should say <strong>DS, switched</strong>.
          </p>
          <Link className="btn-link head inline-block rounded-sm bg-tape px-4 py-2 font-semibold text-white" href={`/study/${target}`}>
            Open study B ({target}) →
          </Link>
        </>
      ) : null,
      doneNote: my ? (
        <>
          You challenged <Link className="link" href={`/study/${my.study.id}`}>{my.study.id}</Link>; the network read it as <strong>{my.reading.mask || "…"}</strong>.
        </>
      ) : null,
    },
    {
      title: "Wait 15 minutes, then press Settle",
      done: settled,
      body: my ? (
        <>
          <p className="mb-3 text-[14.5px]">
            The study&apos;s researcher may appeal for 15 minutes (the demo lab never does). When the window closes, press <strong>Settle</strong> on the study page. The study is stamped <strong>OUTCOME SWITCHED</strong> and its 1 GEN bond goes to your credit, with your stake back. You can leave and come back; nothing is lost.
          </p>
          <Link className="btn-link head inline-block rounded-sm bg-tape px-4 py-2 font-semibold text-white" href={`/study/${my.study.id}`}>
            Open {my.study.id} to settle →
          </Link>
        </>
      ) : null,
      doneNote: "Settled: the bond went to your credit. Withdraw it from My notebook whenever you like.",
    },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <div className="slip px-4 py-4 sm:px-5">
      <ol className="space-y-3">
        {steps.map((s, i) => {
          const isNow = i === current;
          return (
            <li key={s.title} className={cx("rounded-sm border-l-4 px-3 py-2", s.done ? "border-ok bg-ok/5" : isNow ? "border-tape bg-paper" : "border-ink-3/30 opacity-60")}>
              <div className="flex items-baseline gap-3">
                <span className={cx("mono w-7 shrink-0 text-center text-[15px] font-bold", s.done ? "text-ok" : isNow ? "text-tape" : "text-ink-3")}>{s.done ? "✓" : i + 1}</span>
                <span className="head text-[16.5px] font-bold">{s.title}</span>
                {isNow && <span className="hand text-[15px] text-tape">← you are here</span>}
              </div>
              {s.done && s.doneNote && <p className="mt-1 pl-10 text-[14px] text-ink-2">{s.doneNote}</p>}
              {isNow && <div className="mt-2 pl-10">{s.body}</div>}
            </li>
          );
        })}
      </ol>
      {current === -1 && (
        <p className="hand mt-3 text-[17px] text-ok">All done. You caught an outcome switch and were paid its bond. Studies A, C and D show the other verdicts.</p>
      )}
    </div>
  );
}
