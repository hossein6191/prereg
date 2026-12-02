// The browser's side of the demo lab: its status, one step of opening fresh studies, and asking it to
// self-report study D. Every answer is checked before it is believed.

import { sentence } from "./format.ts";
import { asRow, num, str } from "./parse.ts";
import type { DemoSet, Letter } from "./demo-script.ts";

export type DemoStatus = { online: boolean; reason: string; lab: string; set: DemoSet };

const HASH = /^0x[0-9a-fA-F]{64}$/;
const LETTERS: Letter[] = ["A", "B", "C", "D"];

export function mapDemoStatus(raw: unknown): DemoStatus {
  const b = asRow(raw);
  const set = asRow(b.set);
  const idsRaw = asRow(set.ids);
  const ids: Partial<Record<Letter, string>> = {};
  for (const l of LETTERS) if (/^P\d+$/.test(str(idsRaw[l]))) ids[l] = str(idsRaw[l]);
  const next = LETTERS.includes(str(set.next) as Letter) ? (str(set.next) as Letter) : "";
  return {
    online: b.online === true,
    reason: str(b.reason),
    lab: /^0x[0-9a-f]{40}$/.test(str(b.lab).toLowerCase()) ? str(b.lab).toLowerCase() : "",
    set: { ids, next, complete: set.complete === true },
  };
}

export async function readDemoStatus(): Promise<DemoStatus> {
  try {
    const res = await fetch("/api/demo/status", { cache: "no-store" });
    return mapDemoStatus(await res.json());
  } catch {
    return { online: false, reason: "the site's server did not answer", lab: "", set: { ids: {}, next: "A", complete: false } };
  }
}

export type StepAnswer = { ok: true; hashes: string[]; entered: string; set: DemoSet; note: string } | { ok: false; reason: string; retryAfter: number };

export async function openDemoStep(): Promise<StepAnswer> {
  try {
    const res = await fetch("/api/demo/open", { method: "POST", cache: "no-store" });
    const a = asRow(await res.json());
    if (a.ok === true) {
      const hashes = Array.isArray(a.hashes) ? a.hashes.map(String).filter((h) => HASH.test(h)) : [];
      return { ok: true, hashes, entered: str(a.entered), set: mapDemoStatus({ set: a.set }).set, note: str(a.note) };
    }
    return { ok: false, reason: sentence(str(a.reason, "the demo lab did not answer")), retryAfter: num(a.retryAfter) };
  } catch {
    return { ok: false, reason: "The site's server did not answer. Try again in a minute.", retryAfter: 0 };
  }
}

export async function askSelfReport(study: string): Promise<{ ok: true; hash: string } | { ok: false; reason: string }> {
  try {
    const res = await fetch("/api/demo/self-report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ study }) });
    const a = asRow(await res.json());
    if (a.ok === true && HASH.test(str(a.hash))) return { ok: true, hash: str(a.hash) };
    return { ok: false, reason: sentence(str(a.reason, "the demo lab did not answer")) };
  } catch {
    return { ok: false, reason: "The site's server did not answer. Try again in a minute." };
  }
}
