"use client";

// A new entry: the researcher's path. Five closed fields, the results prefixes, a bond and a window. Nothing is
// signed until every field passes the register's own rules (lib/check.ts mirrors them).

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/button";
import { CreditBox, useCredit } from "@/components/credit-box";
import { Entry, EntryTitle, MarginNote, PageHead } from "@/components/notebook";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { MAX_BOND, MAX_WINDOW, MIN_BOND, MIN_WINDOW, SIZES, lineProblem, rulesProblem } from "@/lib/check";
import { DEMO_PREFIX, STUDY } from "@/lib/demo-script";
import { FEE_NOTE } from "@/lib/fees";
import { gen, parseGen } from "@/lib/format";
import { asRow, str } from "@/lib/parse";

type Form = { title: string; outcome: string; measure: string; comparison: string; time: string; prefix: string; bond: string; hours: string };
const EMPTY: Form = { title: "", outcome: "", measure: "", comparison: "", time: "", prefix: "https://", bond: "0.2", hours: "2" };

export function NewView() {
  const w = useWallet();
  const credit = useCredit(w.address);
  const [f, setF] = React.useState<Form>(EMPTY);
  const [made, setMade] = React.useState("");
  const tx = useTx((s) => {
    const id = str(asRow(s.result).study);
    if (/^P\d+$/.test(id)) setMade(id);
  });
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value.replace(/[\r\n]+/g, " ") }));
  const bond = parseGen(f.bond);
  const window = Math.round(Number(f.hours) * 3600);
  const problems: [keyof Form, string][] = (
    [
      ["title", lineProblem(f.title, SIZES.title, "the title")],
      ["outcome", lineProblem(f.outcome, SIZES.outcome, "the primary outcome")],
      ["measure", lineProblem(f.measure, SIZES.measure, "the measure")],
      ["comparison", lineProblem(f.comparison, SIZES.comparison, "the comparison")],
      ["time", lineProblem(f.time, SIZES.time, "the time point")],
      ["prefix", rulesProblem(f.prefix)],
      ["bond", !bond || bond < MIN_BOND || bond > MAX_BOND ? "the bond is 0.04 to 100 GEN" : ""],
      ["hours", !Number.isFinite(window) || window < MIN_WINDOW || window > MAX_WINDOW ? "the window is half an hour to five years" : ""],
    ] as [keyof Form, string][]
  ).filter(([, p]) => p);
  const why = (k: keyof Form) => problems.find(([x]) => x === k)?.[1];
  const short = bond !== null && credit.data !== null && credit.data < bond;
  const busy = tx.signing || (!!tx.hash && !tx.final);

  const field = (k: keyof Form, label: string, hint: string, area = false) => (
    <label className="block">
      <span className="form-label">{label}</span>
      {area ? <textarea className="field mt-0.5 min-h-[56px]" value={f[k]} onChange={set(k)} /> : <input className="field mt-0.5" value={f[k]} onChange={set(k)} />}
      <span className={"mt-0.5 block text-[13px] " + (why(k) && f[k] !== EMPTY[k] ? "text-no" : "text-ink-3")}>{why(k) && f[k] !== EMPTY[k] ? why(k) : hint}</span>
    </label>
  );

  return (
    <>
      <PageHead title="New entry" kicker="Preregister a study's primary outcome, before the data. You become its researcher." page="new" date="before the data" />
      <Entry margin={<>The entry</>}>
        <EntryTitle>Preregistration</EntryTitle>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="plain" onClick={() => setF({ title: STUDY.D[0], outcome: STUDY.D[1], measure: STUDY.D[2], comparison: STUDY.D[3], time: STUDY.D[4], prefix: DEMO_PREFIX, bond: "0.2", hours: "2" })}>
            Fill in the example (study D)
          </Button>
          <span className="hand text-[16px]">then self-report its page from the study&apos;s page: you play the researcher.</span>
        </div>
        <div className="grid gap-4">
          {field("title", "Title", "10 to 120 characters, printable ASCII, one line.")}
          {field("outcome", "Primary outcome", "The one outcome the paper must lead with. 10 to 200 characters.", true)}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("measure", "Measured by", "The instrument or method. 5 to 200 characters.")}
            {field("comparison", "Comparison", "Intervention versus control. 5 to 200 characters.")}
          </div>
          {field("time", "Time point", "When it is measured, such as Week 6. 2 to 80 characters.")}
          {field("prefix", "Results prefixes", "Where the results will be published: https://host/folder/, up to four, separated by commas. Only pages under them can be read.")}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("bond", "Bond (GEN)", `0.04 to 100. A challenge stakes a quarter of it${bond ? `: ${gen(bond / 4n)}` : ""}.`)}
            {field("hours", "Window (hours)", "How long the study takes readings: at least half an hour.")}
          </div>
        </div>
        <MarginNote className="mt-4">The register reads only text a reader sees, at most 6,000 characters of it. Name the results or abstract page, not the full paper.</MarginNote>
      </Entry>
      <Entry margin={<>Sign</>}>
        <EntryTitle>Hold the bond and enter it</EntryTitle>
        <CreditBox suggest={f.bond || "0.2"} compact />
        {short && <p className="mt-2 text-[14.5px] text-no">Your credit is below the bond. Deposit at least {bond ? gen(bond) : "the bond"} first.</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            disabled={!w.address || !w.onStudio || problems.length > 0 || short || busy}
            onClick={() => {
              setMade("");
              void tx.start({ fn: "register", args: [f.title.trim(), f.outcome.trim(), f.measure.trim(), f.comparison.trim(), f.time.trim(), f.prefix.trim(), bond!.toString(), window], label: "Preregister" });
            }}
          >
            Preregister
          </Button>
          {problems.length > 0 && <span className="text-[14px] text-ink-2">{problems.length} field{problems.length === 1 ? "" : "s"} still to fix.</span>}
          {!w.address && <span className="text-[14px] text-ink-2">Connect a wallet first.</span>}
        </div>
        <p className="hand mt-2 text-[15.5px]">{FEE_NOTE}</p>
        <SignState signing={tx.signing} error={tx.error} />
        {tx.hash && tx.call && (
          <TxWells
            hash={tx.hash}
            label={tx.call.label}
            kind="plain"
            onDone={tx.onDone}
            success={() =>
              made ? (
                <>
                  Entered as <Link className="link font-bold" href={`/study/${made}`}>{made}</Link>. Your bond is held from your credit.
                </>
              ) : (
                <>Entered.</>
              )
            }
          />
        )}
      </Entry>
    </>
  );
}
