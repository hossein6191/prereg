// What the register's letters, states and money moves mean, in words. Pure: node runs it in tests/unit.

import { gen } from "./format.ts";
import type { Outcome, Reading, Study, StudyStatus } from "./parse.ts";

/** The first letter of the mask: the PRIMARY question, asked in both orders. */
export const PRIMARY_LETTER: Record<string, string> = {
  R: "reported as the primary outcome, in both orders",
  D: "demoted or missing, in both orders",
  U: "not settled: the two orders disagreed, or the page does not report this study",
};

/** The second letter: the SWITCH question, asked in both orders. */
export const SWITCH_LETTER: Record<string, string> = {
  S: "another outcome presented as primary, in both orders",
  N: "no other outcome presented as primary, in both orders",
  U: "not settled: the two orders disagreed, or the page does not report this study",
};

/** The mask in two lines a person can read: what each question came to. */
export function maskWords(mask: string): { primary: string; switch: string } {
  const p = mask?.[0] ?? "";
  const s = mask?.[1] ?? "";
  return {
    primary: PRIMARY_LETTER[p] ?? "no answer recorded",
    switch: SWITCH_LETTER[s] ?? "no answer recorded",
  };
}

export const OUTCOME_WORD: Record<Outcome, string> = {
  faithful: "faithful",
  switched: "outcome switched",
  demoted: "primary demoted",
  unclear: "unclear",
  repeat: "repeat",
};

/** One line per outcome: what the network found. */
export const OUTCOME_LINE: Record<Outcome, string> = {
  faithful: "The page reports the registered outcome as its primary outcome, and no other.",
  switched: "The page puts another outcome in the registered one's place as primary.",
  demoted: "The page demotes or leaves out the registered outcome, and names no other primary.",
  unclear: "The four askings did not settle on one reading. Every stake came back and the study stays open.",
  repeat: "The page reads exactly like a page this study has already read. Nothing was judged and every stake came back.",
};

/** The stamp on a study's entry: its words and its ink. */
export const STAMP: Record<StudyStatus, { text: string; sub: string; ink: "ok" | "no" | "warn" | "wait" | "plain" }> = {
  open: { text: "Open", sub: "awaiting results", ink: "plain" },
  pending: { text: "Under appeal window", sub: "a reading waits 15 min", ink: "wait" },
  verified: { text: "As preregistered", sub: "verified on chain", ink: "ok" },
  switched: { text: "Outcome switched", sub: "flagged on chain", ink: "no" },
  demoted: { text: "Primary demoted", sub: "flagged on chain", ink: "warn" },
  lapsed: { text: "Lapsed", sub: "no verdict in the window", ink: "plain" },
};

export const SETTLED_BY: Record<string, string> = {
  immediate: "settled in the same call (nothing to appeal)",
  window: "settled after its appeal window",
  waived: "settled early by the researcher, who waived the appeal",
  appeal: "settled by its appeal",
  "": "",
};

/** Names an address for the person reading: "you", "the researcher", "the registry", or the short address. */
export type Namer = (address: string) => string;

export function namer(opts: { me?: string; researcher?: string; registry?: string; lab?: string }): Namer {
  const me = (opts.me || "").toLowerCase();
  return (address: string) => {
    const a = (address || "").toLowerCase();
    if (!a) return "nobody";
    const tags: string[] = [];
    if (me && a === me) tags.push("you");
    if (opts.researcher && a === opts.researcher.toLowerCase()) tags.push(opts.lab && a === opts.lab.toLowerCase() ? "the demo lab (researcher)" : "the researcher");
    else if (opts.lab && a === opts.lab.toLowerCase()) tags.push("the demo lab");
    if (opts.registry && a === opts.registry.toLowerCase()) tags.push("the registry");
    if (tags.length) return tags.join(", ");
    return a.slice(0, 6) + "…" + a.slice(-4);
  };
}

/**
 * Who got what from one reading, in the order the money moved. `study` gives the bond and the stake (a settled
 * reading's own stake field is zero once it has moved).
 */
export function moneyLines(r: Reading, study: Pick<Study, "bond" | "stake" | "researcher">, name: Namer): string[] {
  const bond = BigInt(study.bond || "0");
  const stake = BigInt(study.stake || "0");
  const checker = r.kind === "challenge" ? r.by : "";
  const out: string[] = [];
  if (r.state === "pending") {
    out.push(`Held by the register until this reading settles: the researcher's bond of ${gen(bond)}${checker ? `, and ${poss(name(checker))} stake of ${gen(stake)}` : ""}.`);
    return out;
  }
  if (r.settledBy === "immediate") {
    out.push(
      checker
        ? `Nothing moved. ${sentenceCase(poss(name(checker)))} stake of ${gen(stake)} was never taken from its credit, and the researcher's bond stays held for another page.`
        : "Nothing moved. The researcher's bond stays held for another page.",
    );
    return out;
  }
  const final = r.final;
  if (r.appealResult) {
    out.push(
      r.appealResult === "overturned"
        ? `The appeal was overturned in ${name(r.appellant)}'s favour: its stake of ${gen(stake)} came back.`
        : `The appeal was upheld against ${name(r.appellant)}: its stake of ${gen(stake)} went to ${name(r.appealBondTo)}.`,
    );
  }
  if (final === "unclear") {
    out.push(`The second reading was unclear: ${checker ? `${poss(name(checker))} stake came back, ` : ""}the bond stays held and the study is open again.`);
    return out;
  }
  if (final === "faithful") {
    out.push(`The researcher's bond of ${gen(bond)} went back to ${name(study.researcher)}.`);
    if (checker) out.push(`${sentenceCase(poss(name(checker)))} stake of ${gen(stake)} went to the researcher, ${name(study.researcher)}.`);
    return out;
  }
  const forfeit = BigInt(r.forfeit || "0");
  if (forfeit > 0n) out.push(`${gen(forfeit)} of the bond went to ${name(r.forfeitTo)}.`);
  if (bond - forfeit > 0n) out.push(`The other ${gen(bond - forfeit)} of the bond went back to the researcher, ${name(study.researcher)}.`);
  if (checker) out.push(`${sentenceCase(poss(name(checker)))} stake of ${gen(stake)} came back.`);
  return out;
}

const sentenceCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** "your" for the visitor, "the researcher's" for anyone else. */
const poss = (n: string) => (n === "you" ? "your" : n.startsWith("you, ") ? `your (${n.slice(5)})` : `${n}'s`);
