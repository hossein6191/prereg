// Every waiting moment on the site answers the same five questions: what is happening and who it waits for,
// how long, whether you must do anything now, whether you can leave and where it will be, and where your
// money is. Plus which actions the contract allows this visitor right now. Pure: node runs it in tests/unit
// for every state and every role.

import { gen, span } from "./format.ts";
import type { Reading, Study } from "./parse.ts";
import { OUTCOME_WORD } from "./words.ts";

export type Guide = { now: string; time: string; need: string; leave: string; money: string };

/** Who the visitor is to this study. */
export type Role = "researcher" | "checker" | "other" | "guest";

export const APPEAL_WINDOW = 900;

export function roleOf(study: Study, current: Reading | null, me: string): Role {
  const a = (me || "").toLowerCase();
  if (!a) return "guest";
  if (a === study.researcher) return "researcher";
  if (current && current.kind === "challenge" && current.by === a) return "checker";
  return "other";
}

/** The phase a study is in by the chain's clock. */
export type Phase = "open" | "closed" | "appeal" | "settle" | "final";

export function phaseOf(study: Study, current: Reading | null, now: number): Phase {
  if (study.status === "open") return now < study.closesAt ? "open" : "closed";
  if (study.status === "pending") return current && now < current.appealEnd ? "appeal" : "settle";
  return "final";
}

const LEAVE = "Yes. Everything is on chain: this study's page shows it whenever you come back, from any device.";

export function studyGuide(study: Study, current: Reading | null, me: string, now: number): Guide {
  const role = roleOf(study, current, me);
  const phase = phaseOf(study, current, now);
  const bond = gen(study.bond);
  const stake = gen(study.stake);
  const mine = role === "researcher";
  if (phase === "open") {
    return {
      now: "The study is open. The register waits for a results page under the study's prefix, sent by the researcher (a self-report) or by anyone else (a challenge).",
      time: `The window closes in ${span(study.closesAt - now)}, by the chain's clock.`,
      need: mine
        ? "Nothing yet. Once your results are out you may self-report the page to earn the verified mark early, with your bond at stake."
        : role === "guest"
          ? "Nothing. Connect a wallet if you want to challenge with a published results page."
          : `Nothing, unless the results are out: then you may challenge with the page. A challenge stakes ${stake} from your credit.`,
      leave: LEAVE,
      money: mine ? `Your bond of ${bond} is held by the register until a verdict, or until the window ends with none.` : "None of yours is in this study.",
    };
  }
  if (phase === "closed") {
    return {
      now: "The window ended with no verdict. The study takes no more readings and waits for anyone to lapse it.",
      time: "Now. Lapsing is one transaction, about a minute.",
      need: role === "guest" ? "Nothing. Anyone with a wallet may lapse it." : "Nothing is required. Anyone, you included, may lapse it. Lapsing can only return the bond to the researcher.",
      leave: LEAVE,
      money: mine ? `Your bond of ${bond} is still held. Lapsing puts it back in your credit.` : "None of yours is in this study.",
    };
  }
  if (phase === "appeal" && current) {
    const word = OUTCOME_WORD[current.outcome];
    const left = span(current.appealEnd - now);
    const against = current.outcome === "faithful" ? "anyone but the researcher" : "the researcher";
    let need: string;
    if (current.outcome === "faithful") {
      need = mine
        ? "Nothing. A faithful reading cannot be appealed by the researcher or settled early. It becomes the verified mark when the window closes."
        : role === "guest"
          ? "Nothing. Anyone with a wallet who thinks the page does not report the registered outcome as primary may appeal."
          : `Only if you disagree: appeal now with a short reason. An appeal stakes ${stake}. Otherwise nothing.`;
    } else {
      need = mine
        ? `Your choice. Appeal now with a reason (it stakes ${stake}), or settle now to accept the reading, which waives your appeal. If you do neither, anyone may settle it once the window closes.`
        : "Nothing. Only the researcher may appeal this reading. Anyone may settle it once the window closes.";
    }
    return {
      now: `The network read the page: ${word}. The reading waits for one appeal by ${against} before it settles.`,
      time: `The appeal window closes in ${left}, by the chain's clock.`,
      need,
      leave: LEAVE,
      money: heldMoney(study, current, role),
    };
  }
  if (phase === "settle" && current) {
    return {
      now: `The appeal window has closed. The ${OUTCOME_WORD[current.outcome]} reading waits for anyone to settle it.`,
      time: "Now. Settling is one transaction, about a minute.",
      need: role === "guest" ? "Nothing. Anyone with a wallet may settle it." : "Nothing is required. Anyone, you included, may settle it, and the money then moves as the reading says.",
      leave: LEAVE,
      money: heldMoney(study, current, role),
    };
  }
  return {
    now: study.status === "lapsed" ? "Final: the window ended with no verdict and the study lapsed." : `Final: ${study.status === "verified" ? "verified as preregistered" : "flagged"}. A settled verdict cannot be read again.`,
    time: "Nothing is running.",
    need: "Nothing. A settled verdict is final.",
    leave: LEAVE,
    money: "Everything this study held has moved. Any share of yours is in your free credit, and Withdraw on My notebook pays it out.",
  };
}

function heldMoney(study: Study, r: Reading, role: Role): string {
  const parts = [`the researcher's bond of ${gen(study.bond)}`];
  if (r.kind === "challenge") parts.push(`${role === "checker" ? "your" : "the checker's"} stake of ${gen(study.stake)}`);
  const whose = role === "researcher" ? " Your bond is part of it." : "";
  return `Held by the register: ${parts.join(" and ")}. It moves when the reading settles.${whose}`;
}

/** While one of the visitor's own transactions goes through. */
export type SendKind = "judged" | "plain" | "wallet";

export function sendingGuide(kind: SendKind, stake = "0"): Guide {
  if (kind === "wallet")
    return {
      now: "Your wallet is asking you to sign. Nothing has been sent yet.",
      time: "Until you answer the wallet.",
      need: "Yes: approve or reject it in the wallet. It shows the fee deposit too.",
      leave: "Not yet. Leaving now cancels nothing because nothing was sent.",
      money: "Still in your wallet.",
    };
  if (kind === "judged")
    return {
      now: "Every validator fetches the page itself, keeps the text a reader sees, hashes it with sha256 and asks the two questions in both orders. Then they compare the whole answer exactly.",
      time: "Usually 1 to 3 minutes. On a busy network it can take up to 10.",
      need: "Nothing. Do not send it again: the progress shows below.",
      leave: "Yes. The reading lands on the study's page whether or not this tab stays open.",
      money:
        BigInt(stake || "0") > 0n
          ? `Your stake of ${gen(stake)} leaves your credit only if the reading is judged (faithful, switched or demoted). On unclear or repeat it is never taken. The fee deposit, about 0.1 GEN, comes back except the part used.`
          : "No stake on this call. The fee deposit, about 0.1 GEN, comes back except the part used.",
    };
  return {
    now: "The validators are processing the transaction. No page is read and no model runs.",
    time: "About 30 to 60 seconds.",
    need: "Nothing. Do not send it again.",
    leave: "Yes. The result is on chain whether or not this tab stays open.",
    money: "The fee deposit, about 0.1 GEN, comes back except the part used.",
  };
}

/** While the demo lab enters fresh studies. */
export function demoOpenGuide(entered: number): Guide {
  return {
    now: `The demo lab is preregistering four fresh studies, one transaction each. ${entered} of 4 entered so far.`,
    time: `About 40 seconds per study, so about ${Math.max(1, Math.ceil(((4 - entered) * 40) / 60))} min left.`,
    need: "Nothing. Keep this tab open so it can ask for the next one; it continues where it stopped if you come back.",
    leave: "Yes, but the remaining studies are entered only while a page asks for them. Press the button again when you come back.",
    money: "None of yours. The demo lab holds a 1 GEN bond on each study from its own credit.",
  };
}

/** What this visitor may do on this study right now, with the reason when not. */
export type Action = { key: "challenge" | "self_report" | "appeal" | "settle" | "lapse"; ok: boolean; why: string };

export function actionsFor(study: Study, current: Reading | null, me: string, now: number, credit: bigint): Action[] {
  const role = roleOf(study, current, me);
  const phase = phaseOf(study, current, now);
  const stake = BigInt(study.stake || "0");
  const guest = role === "guest";
  const out: Action[] = [];
  const noWallet = "Connect a wallet first.";
  if (phase === "open") {
    if (role === "researcher") out.push({ key: "self_report", ok: true, why: "" });
    else out.push({ key: "challenge", ok: !guest && credit >= stake, why: guest ? noWallet : credit < stake ? `A challenge stakes ${gen(stake)} from your credit. Deposit first.` : "" });
  }
  if (phase === "closed") out.push({ key: "lapse", ok: !guest, why: guest ? noWallet : "" });
  if (phase === "appeal" && current) {
    const mayAppeal = current.outcome === "faithful" ? role !== "researcher" : role === "researcher";
    if (mayAppeal) out.push({ key: "appeal", ok: !guest && credit >= stake, why: guest ? noWallet : credit < stake ? `An appeal stakes ${gen(stake)} from your credit. Deposit first.` : "" });
    if (role === "researcher" && current.outcome !== "faithful") out.push({ key: "settle", ok: true, why: "" });
  }
  if (phase === "settle") out.push({ key: "settle", ok: !guest, why: guest ? noWallet : "" });
  return out;
}

export const APPEAL_SECONDS_LEFT = (r: Reading, now: number) => Math.max(0, r.appealEnd - now);
