"use client";

// How it works, in the contract's own words: rules() from the register, word for word. While Studio is slow the
// copy kept in lib/contract-rules.ts (read from the same register) stands in, and the page says which it shows.

import * as React from "react";

import { useRead } from "@/components/hooks";
import { Entry, EntryTitle, MarginNote, PageHead } from "@/components/notebook";
import { readRules } from "@/lib/chain";
import { RULES_COPY } from "@/lib/contract-rules";
import { asRow, str } from "@/lib/parse";

type R = Record<string, unknown>;
const obj = (v: unknown): R => asRow(v);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);

function Quote({ children }: { children: React.ReactNode }) {
  return <blockquote className="slip border-l-4 border-ink px-4 py-2.5 text-[15.5px]">{children}</blockquote>;
}

function Pairs({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid gap-x-4 gap-y-1.5 text-[15px] sm:grid-cols-[9rem_1fr]">
      {rows.map(([k, v]) => (
        <React.Fragment key={k}>
          <dt className="mono font-medium">{k}</dt>
          <dd>{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

export function HowView() {
  const live = useRead(() => readRules(), []);
  const r: R = live.data && live.data.questions ? live.data : (RULES_COPY as unknown as R);
  const q = obj(r.questions);
  const m = obj(r.meanings);
  const money = obj(r.money);
  const who = obj(r.who);
  return (
    <>
      <PageHead title="Method" kicker={<>The contract&apos;s own words, from <span className="mono">rules()</span> on the register.</>} page="method" date={live.data?.questions ? "read live" : live.loading ? "reading…" : "kept copy"} />
      <Entry margin={<>The two<br />questions</>}>
        <EntryTitle>What every validator asks</EntryTitle>
        <div className="space-y-4">
          <div>
            <div className="form-label mb-1">PRIMARY</div>
            <Quote>{str(q.primary)}</Quote>
            <p className="mt-2 text-[14.5px] text-ink-2">{str(m.primary)}</p>
          </div>
          <div>
            <div className="form-label mb-1">SWITCH</div>
            <Quote>{str(q.switch)}</Quote>
            <p className="mt-2 text-[14.5px] text-ink-2">{str(m.switch)}</p>
          </div>
        </div>
        <MarginNote className="mt-3">Each question is asked twice: once with the registration first, once with the page first.</MarginNote>
      </Entry>
      <Entry margin={<>The four<br />askings</>}>
        <EntryTitle>In both orders</EntryTitle>
        <ol className="space-y-1.5 text-[15px]">
          {list(r.askings).map((a) => (
            <li key={a} className="mono text-[13.5px]">
              {a}
            </li>
          ))}
        </ol>
      </Entry>
      <Entry margin={<>The letters</>}>
        <EntryTitle>The mask, and what it decides</EntryTitle>
        <Pairs rows={Object.entries(obj(r.mask)).map(([k, v]) => [k, str(v)])} />
        <div className="mt-4">
          <Pairs rows={Object.entries(obj(r.outcomes)).map(([k, v]) => [k, str(v)])} />
        </div>
        <p className="mt-4 text-[15px]">
          <span className="form-label">The agreed value </span>
          <span className="mono text-[13.5px]">{str(r.value)}</span>
        </p>
        <p className="mt-2 text-[15px]">
          <span className="form-label">Compared </span>
          {str(r.compared)}
        </p>
      </Entry>
      <Entry margin={<>The page</>}>
        <EntryTitle>What is read, and what is not</EntryTitle>
        <p className="text-[15px]">{str(r.page)}</p>
        <p className="mt-2 text-[15px]">{str(r.not_asked)}</p>
        <p className="mt-2 text-[15px]">{str(r.untrusted)}</p>
        <p className="mt-2 text-[15px]">{str(r.once)}</p>
      </Entry>
      <Entry margin={<>Appeal</>}>
        <EntryTitle>One appeal, by the side it went against</EntryTitle>
        <p className="text-[15px]">{str(r.appeal)}</p>
      </Entry>
      <Entry margin={<>Who</>}>
        <EntryTitle>Who may do what</EntryTitle>
        <Pairs rows={Object.entries(who).map(([k, v]) => [k, str(v)])} />
      </Entry>
      <Entry margin={<>Money</>}>
        <EntryTitle>Where the money goes</EntryTitle>
        <Pairs rows={Object.entries(money).map(([k, v]) => [k, str(v)])} />
      </Entry>
      <Entry margin={<>Limits</>}>
        <EntryTitle>The limits, stated plainly</EntryTitle>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
          {list(r.limits).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Entry>
    </>
  );
}
