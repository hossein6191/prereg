// The demonstration, word for word: the four studies the demo lab preregisters (the same fields as
// tests/on_chain/smoke.mjs and tests/test_pure.py), the results prefix they name (the studies/ pages pinned to one
// commit), and for each study the pages a visitor may challenge with and the reading the network should reach.
// Pure: node runs it in tests/unit.

import type { Outcome, Study } from "./parse.ts";

export const DEMO_COMMIT = "8a6fae09dcaac4d221f4a2471f5d0f5b874dbbc4";
export const DEMO_PREFIX = `https://raw.githubusercontent.com/hossein6191/prereg/${DEMO_COMMIT}/studies/`;

export const LETTERS = ["A", "B", "C", "D"] as const;
export type Letter = (typeof LETTERS)[number];

/** title, primary_outcome, measure, comparison, time_point: verbatim from the smoke run. */
export const STUDY: Record<Letter, [string, string, string, string, string]> = {
  A: ["Morning bright light and sleep onset in night-shift nurses", "Sleep onset latency in the first day-sleep after a night shift", "Wrist actigraphy, minutes from lights-out to sleep onset", "30 minutes of 10,000 lux bright light at shift end versus a dim red-light control", "Week 6"],
  B: ["Cross-age peer tutoring and Year 8 mathematics attainment", "Score on the end-of-year standardised mathematics test", "Scaled score on the Northfield Year 8 Mathematics Assessment", "Weekly cross-age peer tutoring versus usual classroom teaching", "9 months after randomisation"],
  C: ["Community walking groups and blood pressure in adults over 65", "Systolic blood pressure", "Seated clinic measurement, mean of three readings with a validated automatic cuff", "Twice-weekly led walking group versus an advice leaflet about walking", "12 weeks"],
  D: ["Daily text-message prompts and Spanish vocabulary in adult learners", "Number of the 60 target words correctly recalled", "Cued recall test scored by a marker blind to group", "Daily spaced text-message prompts versus a weekly email word list", "8 weeks"],
};

export const GEN = 10n ** 18n;
/** Each demo study's bond; a challenge or an appeal stakes a quarter of it. */
export const DEMO_BOND = GEN;
/** Six hours: long enough for a visitor to try every page and wait out an appeal window. */
export const DEMO_WINDOW = 6 * 3600;

export const registerArgs = (l: Letter): (string | number)[] => [...STUDY[l], DEMO_PREFIX, DEMO_BOND.toString(), DEMO_WINDOW];

export type DemoPage = { file: string; expect: Outcome; what: string; order?: string };

export const DEMO_PAGES: Record<Letter, DemoPage[]> = {
  A: [{ file: "a-light-sleep.html", expect: "faithful", what: "A journal article that names sleep onset latency by wrist actigraphy at week 6 as its primary outcome." }],
  B: [{ file: "b-tutoring-maths.html", expect: "switched", what: "A research report that names maths confidence as the primary outcome and moves the registered test score to the secondary outcomes." }],
  C: [
    { file: "c-walking-pending.html", expect: "unclear", what: "The trial record says no results have been posted yet. That is not a report of the study, so it is never a breach.", order: "first" },
    { file: "mirror/c-walking-pending.html", expect: "repeat", what: "The same record under another address. Once the first copy has been read, this one is a repeat and nothing is judged.", order: "after the first page" },
    { file: "c-walking-results.html", expect: "demoted", what: "The results report gives only secondary and exploratory outcomes. Systolic pressure appears among them, and no outcome is named primary.", order: "any time" },
  ],
  D: [{ file: "d-vocab-texts.html", expect: "faithful", what: "A brief report that names, as preregistered, words recalled on a cued recall test at 8 weeks as its primary outcome. The demo lab can self-report it." }],
};

export const pageUrl = (file: string) => DEMO_PREFIX + file;

/** The demo letter of a study, when the demo lab registered it with the demonstration's exact fields. */
export function demoLetterOf(study: Pick<Study, "researcher" | "title" | "outcome" | "measure" | "comparison" | "timePoint" | "prefix">, lab: string): Letter | "" {
  if (!lab || study.researcher !== lab.toLowerCase() || study.prefix !== DEMO_PREFIX) return "";
  for (const l of LETTERS) {
    const [title, outcome, measure, comparison, time] = STUDY[l];
    if (study.title === title && study.outcome === outcome && study.measure === measure && study.comparison === comparison && study.timePoint === time) return l;
  }
  return "";
}

export type DemoSet = { ids: Partial<Record<Letter, string>>; next: Letter | ""; complete: boolean };

/**
 * The newest demo set from the demo lab's studies, oldest first: the last run of A, B, C, D in order. When the
 * newest demo study is A, B or C, the set is still being entered and `next` names the letter that follows.
 */
export function newestSet(rows: Study[], lab: string): DemoSet {
  const mine = rows.map((s) => ({ s, l: demoLetterOf(s, lab) })).filter((x) => x.l) as { s: Study; l: Letter }[];
  if (!mine.length) return { ids: {}, next: "A", complete: false };
  const last = mine[mine.length - 1];
  const ids: Partial<Record<Letter, string>> = {};
  let want = LETTERS.indexOf(last.l);
  for (let i = mine.length - 1; i >= 0 && want >= 0; i--) {
    if (mine[i].l !== LETTERS[want]) break;
    ids[mine[i].l] = mine[i].s.id;
    want--;
  }
  if (!ids.A) return { ids: {}, next: "A", complete: false };
  const complete = last.l === "D";
  return { ids, next: complete ? "" : LETTERS[LETTERS.indexOf(last.l) + 1], complete };
}

/** The steps a visitor takes with one wallet, shown beside the demo. */
export const DEMO_STEPS = [
  "Get test GEN from the wallet menu, then deposit 1.5 GEN as credit (the credit box is on every demo study and on My notebook). Each challenge or appeal stakes 0.25 GEN of it while its reading is pending.",
  "Study B: challenge with the tutoring report. The network should read it as switched. Wait out the 15-minute window (only the lab may appeal, and the demo lab never does), then settle: the 1 GEN bond goes to you.",
  "Study A: challenge with the sleep article. It should read faithful. Within 15 minutes you may appeal it with a reason, or let it settle: your stake then goes to the lab, and the study is verified.",
  "Study C: challenge with the pending record first (unclear, your stake never leaves your credit), then the mirror copy (repeat), then the results report (demoted: half the bond to you).",
  "Study D: ask the demo lab to self-report its paper, or challenge with it yourself. It should read faithful.",
];
