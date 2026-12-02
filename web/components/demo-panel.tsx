"use client";

// The demo lab on the front page: whether it is online, its four newest demo studies, and the button that has it
// preregister four fresh ones. Opening is a few steps (a deposit when the lab needs credit, then one register()
// per study); the page asks for the next step until all four are in.

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/button";
import { useRead } from "@/components/hooks";
import { IconFlask } from "@/components/icons";
import { GuideBox } from "@/components/notebook";
import { invalidateReads, txUrl } from "@/lib/chain";
import { openDemoStep, readDemoStatus, type DemoStatus } from "@/lib/demo-client";
import { DEMO_STEPS, LETTERS, STUDY, type DemoSet } from "@/lib/demo-script";
import { short } from "@/lib/format";
import { demoOpenGuide } from "@/lib/guide";

export function useDemo() {
  return useRead<DemoStatus>(readDemoStatus, []);
}

const entered = (set: DemoSet) => LETTERS.filter((l) => set.ids[l]).length;

export function DemoPanel() {
  const demo = useDemo();
  const [opening, setOpening] = React.useState(false);
  const [set, setSet] = React.useState<DemoSet | null>(null);
  const [note, setNote] = React.useState("");
  const [hashes, setHashes] = React.useState<string[]>([]);
  const stop = React.useRef(false);
  React.useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );

  const open = async () => {
    setOpening(true);
    setNote("");
    setHashes([]);
    stop.current = false;
    let started = false;
    for (let i = 0; i < 16 && !stop.current; i++) {
      const a = await openDemoStep();
      if (a.ok) {
        started = true;
        setSet(a.set);
        setHashes((h) => [...h, ...a.hashes]);
        setNote(a.note);
        if (a.set.complete && a.entered === "D") break;
        continue;
      }
      // still finalizing, or asked too soon: wait and ask again; anything else ends the run
      if (a.retryAfter > 0 && a.retryAfter <= 30 && (started || i < 3)) {
        setNote(a.reason);
        await new Promise((r) => setTimeout(r, a.retryAfter * 1000));
        continue;
      }
      setNote(a.reason);
      break;
    }
    invalidateReads();
    await demo.refresh();
    setOpening(false);
  };

  const s = demo.data;
  const shown = set && opening ? set : (s?.set ?? null);
  return (
    <div className="slip taped px-4 pt-6 pb-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[19px] font-bold">
          <IconFlask size={20} /> The demo lab
        </h3>
        <span className="mono text-[12px] text-ink-2">
          {demo.loading ? "checking…" : s?.online ? `online · lab ${short(s.lab)}` : `offline${s?.reason ? ": " + s.reason : ""}`}
        </span>
      </div>
      <p className="mt-1 text-[15px]">
        A researcher run by this site. It preregisters the four demonstration studies, word for word, with a 1 GEN bond on each and a six-hour window. You play the checker with one wallet.
      </p>
      {shown && entered(shown) > 0 && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {LETTERS.map((l) => (
            <li key={l} className="border-l-4 border-tape/60 bg-paper/70 px-3 py-2">
              <div className="hand text-[16px]">Study {l}</div>
              {shown.ids[l] ? (
                <Link className="link head text-[15px] font-semibold" href={`/study/${shown.ids[l]}`}>
                  {shown.ids[l]} · {STUDY[l][0]}
                </Link>
              ) : (
                <span className="text-[14px] text-ink-3">not entered yet</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {shown && !shown.complete && entered(shown) > 0 && !opening && <p className="hand mt-2 text-[16px]">This set is not complete yet. The button enters the rest.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button icon={<IconFlask size={16} />} disabled={opening || !s?.online} onClick={() => void open()}>
          {opening ? "Entering studies…" : shown && !shown.complete && entered(shown) > 0 ? "Finish the demo set" : "Open fresh demo studies"}
        </Button>
        <span className="text-[13px] text-ink-2">The lab signs and pays for these itself. You sign nothing here.</span>
      </div>
      {opening && <GuideBox className="mt-4" guide={demoOpenGuide(set ? entered(set) : 0)} title="While the lab writes" />}
      {note && <p className="hand mt-2 text-[16px]">{note}</p>}
      {hashes.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-3 text-[12px]">
          {hashes.map((h) => (
            <a key={h} className="link mono" href={txUrl(h)} target="_blank" rel="noreferrer">
              {h.slice(0, 10)}…
            </a>
          ))}
        </p>
      )}
      <details className="mt-4">
        <summary className="head cursor-pointer text-[15px] font-semibold">The one-wallet walk-through</summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px]">
          {DEMO_STEPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
