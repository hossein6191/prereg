"use client";

// One study's page in the notebook: the preregistration as it was entered, its stamp, the observation box for
// the phase it is in, what this visitor may do now, and every reading with its mask in words, the page's sha256
// and who got what.

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/button";
import { CreditBox, useCredit } from "@/components/credit-box";
import { useDemo } from "@/components/demo-panel";
import { useAfterTx, useChainNow, usePoll, useRead } from "@/components/hooks";
import { IconExternal, IconFlask, IconLens } from "@/components/icons";
import { Entry, EntryTitle, GuideBox, Line, MarginNote, PageHead, ReadNote, Stamp } from "@/components/notebook";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { readAllReadings, readStats, readStudy, type Call } from "@/lib/chain";
import { askSelfReport } from "@/lib/demo-client";
import { DEMO_PAGES, demoLetterOf, pageUrl } from "@/lib/demo-script";
import { FEE_NOTE } from "@/lib/fees";
import { clock, day, gen, sentence, span } from "@/lib/format";
import { actionsFor, phaseOf, studyGuide } from "@/lib/guide";
import type { Reading, Study } from "@/lib/parse";
import { asRow, str } from "@/lib/parse";
import type { DecodedTx } from "@/lib/rpc";
import { OUTCOME_LINE, OUTCOME_WORD, SETTLED_BY, maskWords, moneyLines, namer, type Namer } from "@/lib/words";

type Loaded = { study: Study | null; readings: Reading[] };

export function StudyView({ id }: { id: string }) {
  const w = useWallet();
  const now = useChainNow();
  const demo = useDemo();
  const stats = useRead(() => readStats(), []);
  const r = useRead<Loaded>(async () => {
    const study = await readStudy(id, { fresh: true });
    return { study, readings: study ? await readAllReadings(id, { fresh: true }) : [] };
  }, [id]);
  useAfterTx(r.refresh);
  const credit = useCredit(w.address);
  const study = r.data?.study ?? null;
  const readings = r.data?.readings ?? [];
  const current = study?.current ? (readings.find((x) => x.id === study.current) ?? null) : null;
  const phase = study ? phaseOf(study, current, now) : "final";
  // a pending reading or an open study: look again every 30 s for someone else's move
  usePoll(r.refresh, 30_000, !!study && phase !== "final");

  if (!study)
    return (
      <>
        <PageHead title={`Study ${id}`} page={id} />
        <ReadNote loading={r.loading} error={r.error} retry={r.retry} what={`study ${id}`} />
        {r.data && !r.data.study && (
          <p className="text-[16px]">
            The register has no study {id}. <Link className="link" href="/registry">See every study</Link>.
          </p>
        )}
      </>
    );

  const lab = demo.data?.lab ?? "";
  const letter = demoLetterOf(study, lab);
  const name = namer({ me: w.address, researcher: study.researcher, registry: stats.data?.registry, lab });
  const pending = current && current.state === "pending" ? current : null;
  return (
    <>
      <PageHead title={study.title} page={study.id} date={day(study.registeredAt)} kicker={letter ? `Demo study ${letter}, preregistered by the demo lab` : undefined} />
      <Entry margin={<>Entered {day(study.registeredAt)}<br />{clock(study.registeredAt)}</>}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <EntryTitle>The preregistration</EntryTitle>
          <Stamp status={study.status} size="lg" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Line label="Primary outcome">
              <span className="hl text-[18px] font-bold">{study.outcome}</span>
            </Line>
          </div>
          <Line label="Measured by">{study.measure}</Line>
          <Line label="Comparison">{study.comparison}</Line>
          <Line label="Time point">{study.timePoint}</Line>
          <Line label="Researcher">{name(study.researcher)}</Line>
          <Line label="Bond held">{gen(study.bond)}</Line>
          <Line label="A challenge or an appeal stakes">{gen(study.stake)}</Line>
          <div className="sm:col-span-2">
            <Line label="Results pages are read under" mono>
              {study.prefix.split(",").join("  ·  ")}
            </Line>
          </div>
          <Line label="Window">
            {study.status === "open" && now ? (now < study.closesAt ? `closes in ${span(study.closesAt - now)}` : "ended") : `closed ${day(study.closesAt)}`}
            <span className="text-ink-3"> · {day(study.closesAt)} {clock(study.closesAt)}</span>
          </Line>
          <Line label="Readings so far">
            {study.readings} ({study.unclear} unclear, {study.repeats} repeat)
          </Line>
        </div>
        <MarginNote className="mt-3">The time on chain is the proof this was written down first.</MarginNote>
      </Entry>

      {(study.status === "verified" || study.status === "switched" || study.status === "demoted") && (
        <Entry margin={<>Settled {day(study.settledAt)}<br />{clock(study.settledAt)}</>}>
          <EntryTitle>The mark</EntryTitle>
          <p className="text-[15px]">What a journal, a funder or a registry binds to, from <span className="mono">mark({study.id})</span>: the verdict and the sha256 of the page text it was given on.</p>
          <div className="mt-3 grid gap-3">
            <Line label="Verdict">{study.status === "verified" ? "verified as preregistered" : `flagged: ${OUTCOME_WORD[study.status === "switched" ? "switched" : "demoted"]}`}</Line>
            <Line label="Page" mono>
              <a className="link break-all" href={study.pageUrl} target="_blank" rel="noreferrer">
                {study.pageUrl}
              </a>
            </Line>
            <Line label="sha256 of the page's text" mono>
              <span className="break-all">{study.pageSha}</span>
            </Line>
          </div>
        </Entry>
      )}

      <Entry margin={now ? <>Now<br />{clock(now)}</> : "Now"}>
        <EntryTitle>Where it stands</EntryTitle>
        {letter && !study.takingReadings && !pending && (
          <p className="slip mb-3 px-4 py-3 text-[15px]" role="note">
            This demo study is finished, so it takes no more challenges. To try it yourself, follow the six steps on the{" "}
            <Link className="link font-semibold" href="/#demo">
              front page
            </Link>
            : they give you a fresh study.
          </p>
        )}
        {now > 0 && <GuideBox guide={studyGuide(study, current, w.address, now)} />}
        <Actions study={study} current={pending} readings={readings} credit={credit.data ?? 0n} now={now} letter={letter} labOnline={!!demo.data?.online} refresh={r.refresh} />
      </Entry>

      <Entry margin={<>{readings.length} reading{readings.length === 1 ? "" : "s"}</>}>
        <EntryTitle>Readings</EntryTitle>
        {readings.length === 0 && <p className="hand text-[18px]">No page has been read for this study yet.</p>}
        <ol className="space-y-6">
          {[...readings].reverse().map((x) => (
            <ReadingCard key={x.id} r={x} study={study} name={name} now={now} />
          ))}
        </ol>
      </Entry>
    </>
  );
}

function ReadingCard({ r, study, name, now }: { r: Reading; study: Study; name: Namer; now: number }) {
  const m = maskWords(r.mask);
  const shown = r.final || r.outcome;
  return (
    <li className="slip px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[17px] font-bold">
          {r.id} · {r.kind === "challenge" ? `a challenge by ${name(r.by)}` : "a self-report by the researcher"}
        </h3>
        <span className="hand text-[16px]">
          {day(r.at)} {clock(r.at)}
        </span>
      </div>
      <p className="mt-1 text-[14px] break-all">
        <a className="link mono text-[12.5px]" href={r.url} target="_blank" rel="noreferrer">
          {r.url}
        </a>
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex items-center gap-1" aria-label={`Mask ${r.mask}`}>
          {(r.mask || "··").split("").map((c, i) => (
            <span key={i} className="mono flex size-11 items-center justify-center border-2 border-ink bg-paper text-[24px] font-medium">
              {c}
            </span>
          ))}
        </div>
        <dl className="grid gap-0.5 text-[14px]">
          <div>
            <dt className="inline font-bold">Primary: </dt>
            <dd className="inline">{m.primary}</dd>
          </div>
          <div>
            <dt className="inline font-bold">Switch: </dt>
            <dd className="inline">{m.switch}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-3 text-[15px]">
        <span className="head font-bold uppercase">{OUTCOME_WORD[r.outcome]}</span>
        {r.outcome !== shown && <> → final <span className="head font-bold uppercase">{OUTCOME_WORD[shown]}</span></>}. {OUTCOME_LINE[r.outcome]}
      </p>
      <p className="mt-1 text-[13px] break-all text-ink-2">
        <span className="form-label">Page text sha256 </span>
        <span className="mono">{r.fp}</span>
      </p>
      {r.state === "pending" && (
        <p className="hand mt-2 text-[17px] text-wait">
          {now && now < r.appealEnd ? `Appeal window: ${span(r.appealEnd - now)} left, for ${r.mayAppeal}.` : "The appeal window has closed: anyone may settle it."}
        </p>
      )}
      {r.appellant && (
        <div className="mt-3 border-l-4 border-wait/60 pl-3 text-[14.5px]">
          <p>
            <strong>Appeal by {name(r.appellant)}:</strong> “{r.reason}”
          </p>
          <p>
            Second reading <span className="mono">{r.appealMask}</span>, {r.appealOutcome ? OUTCOME_WORD[r.appealOutcome] : ""}: the first reading was <strong>{r.appealResult}</strong>.
          </p>
        </div>
      )}
      {r.settledBy && <p className="mt-2 text-[13.5px] text-ink-2">{sentence(SETTLED_BY[r.settledBy])}</p>}
      <div className="mt-2">
        <div className="form-label">Who got what</div>
        <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-[14.5px]">
          {moneyLines(r, study, name).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    </li>
  );
}

function outcomeOf(s: DecodedTx): string {
  const res = asRow(s.result);
  const o = str(res.final || res.outcome);
  return o;
}

function Actions({ study, current, readings, credit, now, letter, labOnline, refresh }: { study: Study; current: Reading | null; readings: Reading[]; credit: bigint; now: number; letter: string; labOnline: boolean; refresh: () => Promise<void> }) {
  const w = useWallet();
  const tx = useTx(() => void refresh());
  const [url, setUrl] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [labMsg, setLabMsg] = React.useState("");
  const acts = now ? actionsFor(study, current, w.address, now, credit) : [];
  const has = (k: string) => acts.find((a) => a.key === k);
  const busy = tx.signing || (!!tx.hash && !tx.final);
  const readUrls = new Set(readings.map((x) => x.url));
  const firstPrefix = study.prefix.split(",")[0] || "";
  const needsStake = acts.some((a) => (a.key === "challenge" || a.key === "appeal") && !a.ok && w.address);

  const send = (c: Call) => void tx.start(c);
  const challenge = (u: string) => send({ fn: "challenge", args: [study.id, u], label: `Challenge ${study.id} with ${u.split("/").pop()}`, judged: true, stake: study.stake });
  const ch = has("challenge");
  const sr = has("self_report");
  const ap = has("appeal");
  const st = has("settle");
  const la = has("lapse");
  const pages = letter ? DEMO_PAGES[letter as keyof typeof DEMO_PAGES] : [];

  const success = (s: DecodedTx) => {
    const o = outcomeOf(s);
    const res = asRow(s.result);
    if (tx.call?.fn === "challenge" || tx.call?.fn === "self_report") return <>The network read the page: <strong>{OUTCOME_WORD[o as keyof typeof OUTCOME_WORD] ?? o}</strong> (mask <span className="mono">{str(res.mask)}</span>). The reading is below.</>;
    if (tx.call?.fn === "appeal") return <>The appeal was <strong>{str(res.result)}</strong>. Final: {OUTCOME_WORD[o as keyof typeof OUTCOME_WORD] ?? o}.</>;
    if (tx.call?.fn === "settle") return <>Settled: {OUTCOME_WORD[o as keyof typeof OUTCOME_WORD] ?? o}. The money has moved; see who got what below.</>;
    if (tx.call?.fn === "lapse") return <>Lapsed. The bond is back in the researcher&apos;s credit.</>;
    return <>Done.</>;
  };

  return (
    <div className="mt-5">
      {!w.address && acts.length > 0 && <p className="text-[15px]">Connect a wallet (top right) to act on this study.</p>}

      {letter && ch && (
        <div className="mb-5">
          <h3 className="head flex items-center gap-2 text-[17px] font-bold">
            <IconFlask size={18} /> Challenge with a demonstration page
          </h3>
          <p className="text-[14.5px] text-ink-2">Each button signs challenge({study.id}, that page) from your wallet. Beside it, the reading the network should reach.</p>
          <ul className="mt-2 space-y-2">
            {pages.map((p) => {
              const u = pageUrl(p.file);
              const done = readUrls.has(u);
              return (
                <li key={p.file} className="grid gap-2 border-l-4 border-tape/50 bg-paper/70 px-3 py-2 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <a className="link mono text-[13px] break-all" href={u} target="_blank" rel="noreferrer">
                        {p.file} <IconExternal size={11} />
                      </a>
                      <span className="hand text-[16px]">
                        should read: <strong className="text-ink">{OUTCOME_WORD[p.expect]}</strong>
                        {p.order ? ` (${p.order})` : ""}
                      </span>
                    </div>
                    <p className="text-[14px]">{p.what}</p>
                  </div>
                  <Button size="sm" variant={p.expect === "switched" || p.expect === "demoted" ? "red" : "blue"} icon={<IconLens size={14} />} disabled={!ch.ok || busy || done || !w.onStudio} onClick={() => challenge(u)}>
                    {done ? "Already read" : "Challenge with this page"}
                  </Button>
                </li>
              );
            })}
          </ul>
          {letter === "D" && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                variant="black"
                disabled={!labOnline || busy || readUrls.has(pageUrl("d-vocab-texts.html"))}
                onClick={async () => {
                  setLabMsg("");
                  const a = await askSelfReport(study.id);
                  if (a.ok) tx.track(a.hash, { fn: "self_report", args: [study.id, pageUrl("d-vocab-texts.html")], label: `The demo lab self-reports ${study.id}`, judged: true });
                  else setLabMsg(a.reason);
                }}
              >
                Ask the lab to self-report
              </Button>
              <span className="text-[13.5px] text-ink-2">The lab signs this one, with its bond at stake. You sign nothing.</span>
            </div>
          )}
          {labMsg && <p className="hand mt-1 text-[16px]">{labMsg}</p>}
        </div>
      )}

      {ch && (
        <div className="mb-5">
          <h3 className="head text-[17px] font-bold">{letter ? "Or name another results page" : "Challenge with a results page"}</h3>
          <p className="text-[14.5px] text-ink-2">
            A page under the study&apos;s prefix, read once per study. You stake {gen(study.stake)}: it goes to the researcher if the page is faithful, and the bond comes to you if it is switched (half if demoted). Nothing is taken on unclear.
          </p>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <input className="field mono min-w-0 flex-1 text-[13.5px]" placeholder={firstPrefix + "…"} value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Results page address" />
            <Button disabled={!ch.ok || busy || !url.trim() || !w.onStudio} icon={<IconLens size={15} />} onClick={() => challenge(url.trim())}>
              Challenge
            </Button>
          </div>
          {!ch.ok && w.address && <p className="mt-1 text-[14px] text-no">{ch.why}</p>}
        </div>
      )}

      {sr && (
        <div className="mb-5">
          <h3 className="head text-[17px] font-bold">Self-report your results page</h3>
          <p className="text-[14.5px] text-ink-2">Your bond is at stake: a faithful reading earns the verified mark after its window, a breach forfeits to the registry.</p>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <input className="field mono min-w-0 flex-1 text-[13.5px]" placeholder={firstPrefix + "…"} value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Results page address" />
            <Button disabled={busy || !url.trim() || !w.onStudio} onClick={() => send({ fn: "self_report", args: [study.id, url.trim()], label: `Self-report ${study.id}`, judged: true })}>
              Self-report
            </Button>
          </div>
        </div>
      )}

      {ap && current && (
        <div className="mb-5">
          <h3 className="head text-[17px] font-bold">Appeal {current.id}</h3>
          <p className="text-[14.5px] text-ink-2">
            The same four askings run again on the same page text, with your reason as one party&apos;s argument. It stakes {gen(study.stake)}: back to you if the reading moves your way, to the other side if it stands. {span(Math.max(0, current.appealEnd - now))} left.
          </p>
          <textarea className="field mt-2 min-h-[78px]" maxLength={300} placeholder="Why the page does not say what the reading says (10 to 300 characters, one line)" value={reason} onChange={(e) => setReason(e.target.value.replace(/[\r\n]+/g, " "))} aria-label="Reason for the appeal" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button variant="red" disabled={!ap.ok || busy || reason.trim().length < 10 || !w.onStudio} onClick={() => send({ fn: "appeal", args: [current.id, reason.trim()], label: `Appeal ${current.id}`, judged: true, stake: study.stake })}>
              Appeal
            </Button>
            <span className="text-[13px] text-ink-3">{reason.trim().length}/300</span>
          </div>
          {!ap.ok && w.address && <p className="mt-1 text-[14px] text-no">{ap.why}</p>}
        </div>
      )}

      {st && current && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Button variant="green" disabled={!st.ok || busy || !w.onStudio} onClick={() => send({ fn: "settle", args: [current.id], label: `Settle ${current.id}` })}>
            Settle {current.id}
          </Button>
          <span className="text-[14px] text-ink-2">{phaseOf(study, current, now) === "appeal" ? "Accepts the reading now and waives your appeal." : "The money moves as the reading says."}</span>
        </div>
      )}

      {la && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Button variant="black" disabled={!la.ok || busy || !w.onStudio} onClick={() => send({ fn: "lapse", args: [study.id], label: `Lapse ${study.id}` })}>
            Lapse {study.id}
          </Button>
          <span className="text-[14px] text-ink-2">Returns the bond to the researcher. Anyone may do it once the window has ended.</span>
        </div>
      )}

      {acts.length > 0 && w.address && <p className="hand text-[15.5px]">{FEE_NOTE}</p>}
      {(needsStake || (letter && ch)) && w.address && <CreditBox compact />}
      <SignState signing={tx.signing} error={tx.error} />
      {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind={tx.call.judged ? "judged" : "plain"} stake={tx.call.stake} onDone={tx.onDone} success={success} />}
      {acts.length === 0 && phaseOf(study, current, now) === "final" && <p className="hand text-[18px]">Nothing more can happen to this study.</p>}
    </div>
  );
}
