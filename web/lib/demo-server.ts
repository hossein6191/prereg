// The demo lab, server side only (imported by app/api/demo/*). It holds one throwaway Studio secret, DEMO_KEY,
// and derives the lab's account from it (lib/demo-key.ts). It signs exactly three kinds of call, each with
// fixed arguments from lib/demo-script.ts:
//
//   deposit()        10 GEN of its own, when its credit cannot hold the next bonds;
//   register(...)    the next of the four demonstration studies, word for word, with the pinned prefix;
//   self_report(...) study D's own results page, on a demo D study that is open and has not read it.
//
// It keeps itself funded from Studio's faucet. It never challenges, appeals, settles, lapses or withdraws, and
// nothing a visitor types is ever signed: a visitor names a study id at most. The key is never logged, never
// returned and never written anywhere.

import { createAccount, createClient } from "genlayer-js";
import { getAddress, type Address } from "viem";

import { balanceOf, contractAddress, newest, readAllReadings, readCredit, readStudiesOf, readStudy, studio, txStatus } from "./chain.ts";
import { deriveLab, keyProblem } from "./demo-key.ts";
import { DEMO_LIMITS, createLimiter } from "./demo-limit.ts";
import { DEMO_BOND, LETTERS, demoLetterOf, newestSet, pageUrl, registerArgs, type DemoSet, type Letter } from "./demo-script.ts";
import { quoteFees } from "./fees.ts";
import { decodeTx, isDone, rpc, sleep, type RawTx } from "./rpc.ts";

const GEN = 10n ** 18n;
export const RPC_DOWN = "Studio's RPC did not answer; try again in a minute";
export const NO_BALANCE = "the demo lab's account holds too little GEN and Studio's faucet did not top it up";

export type DemoStatus = { online: boolean; reason: string; lab: string; set: DemoSet; credit: string };

const off = (reason: string, lab = ""): DemoStatus => ({ online: false, reason, lab, set: { ids: {}, next: "A", complete: false }, credit: "0" });

let derived: { raw: string; value: ReturnType<typeof deriveLab> } | null = null;
function lab() {
  const raw = process.env.DEMO_KEY ?? "";
  if (!derived || derived.raw !== raw) derived = { raw, value: deriveLab(raw) };
  return derived.value;
}

/** The lab signs from its own balance; Studio's faucet refills it when it holds less than it needs. */
async function ensureBalance(address: string, need: bigint): Promise<boolean> {
  const have = await balanceOf(address);
  if (have >= need) return true;
  try {
    await rpc("sim_fundAccount", { account_address: getAddress(address), amount: 30e18 });
  } catch {
    return false;
  }
  for (let i = 0; i < 8; i++) {
    await sleep(2000);
    try {
      if ((await balanceOf(address)) >= need) return true;
    } catch {
      /* one dropped read; ask again */
    }
  }
  return false;
}

async function currentSet(address: string): Promise<DemoSet> {
  const rows = (await newest((o, l) => readStudiesOf(address, o, l, { fresh: true }), 12)).rows;
  return newestSet(rows, address);
}

let cached: { at: number; value: DemoStatus } | null = null;

/** Whether the demo lab can act now, its public address, and its newest demo studies. */
export async function demoStatusNow(opts: { fresh?: boolean } = {}): Promise<DemoStatus> {
  const problem = keyProblem(process.env.DEMO_KEY);
  if (problem) return off(problem);
  const l = lab();
  if (!l) return off("the key set does not derive a usable account; set another DEMO_KEY");
  if (!opts.fresh && cached && Date.now() - cached.at < 15_000) return cached.value;
  try {
    if (!(await ensureBalance(l.address, 3n * GEN))) return off(NO_BALANCE, l.address);
    const [set, credit] = await Promise.all([currentSet(l.address), readCredit(l.address, { fresh: true })]);
    const value: DemoStatus = { online: true, reason: "", lab: l.address, set, credit: credit.toString() };
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return off(RPC_DOWN, l.address);
  }
}

// ---- signing -------------------------------------------------------------------------------------

const limiter = createLimiter({ ...DEMO_LIMITS, perKeyMs: 8_000 });
/** Fresh demo sets per client address per day: each one holds 4 GEN of the lab's credit for six hours. */
const SETS_PER_DAY = 4;
const setsBy = new Map<string, number[]>();
let lastSent: { hash: string; at: number } | null = null;

async function stillMoving(): Promise<boolean> {
  if (!lastSent) return false;
  if (Date.now() - lastSent.at > DEMO_LIMITS.sentHoldMs) return !!(lastSent = null);
  try {
    const tx = await rpc<RawTx | null>("eth_getTransactionByHash", [lastSent.hash]);
    if (tx && isDone(decodeTx(tx))) {
      lastSent = null;
      return false;
    }
  } catch {
    /* unreadable now: still moving, as far as anyone can tell */
  }
  return true;
}

// One signature at a time: two calls signed at once would ask for the same nonce.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function sign(functionName: string, args: (string | number)[], value = 0n): Promise<string> {
  const l = lab()!;
  const hash = await serial(async () => {
    const client = createClient({ chain: studio, account: createAccount(l.key) });
    // Studio v0.123: every write carries the fees quoted for it (lib/fees.ts), paid from the lab's balance.
    const fees = await quoteFees(client);
    return client.writeContract({ address: contractAddress() as Address, functionName, args, value, fees } as never);
  });
  if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("no hash");
  lastSent = { hash, at: Date.now() };
  return hash;
}

/** Waits up to `ms` for a transaction to be done; the decoded status, or null when it is still going. */
async function follow(hash: string, ms: number) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    await sleep(3000);
    try {
      const s = await txStatus(hash);
      if (isDone(s)) return s;
    } catch {
      /* a dropped poll; ask again */
    }
  }
  return null;
}

export type OpenAnswer =
  | { ok: true; hashes: string[]; entered: Letter | ""; set: DemoSet; note: string }
  | { ok: false; reason: string; retryAfter?: number };
export type ServerAnswer<T> = { status: number; body: T };
const no = (status: number, reason: string, retryAfter?: number): ServerAnswer<OpenAnswer> => ({ status, body: retryAfter ? { ok: false, reason, retryAfter } : { ok: false, reason } });

/**
 * POST /api/demo/open: one step of entering a fresh demo set. A step deposits credit when the lab needs it and
 * preregisters the next study of the set (A when the newest set is complete). The page calls it again until all
 * four are in.
 */
export async function openStep(client: string): Promise<ServerAnswer<OpenAnswer>> {
  const s = await demoStatusNow({ fresh: true });
  if (!s.online) return no(503, "the demo lab is offline: " + s.reason);
  const lim = limiter.attempt("open", Date.now());
  if (!lim.ok) return no(429, `the demo lab was asked a moment ago; try again in ${lim.retryAfter} s`, lim.retryAfter);
  if (await stillMoving()) return no(409, "the demo lab is still waiting for its last transaction to be final; the page asks again in a few seconds", 10);
  const l = lab()!;
  const starting = s.set.next === "A";
  if (starting) {
    const dayAgo = Date.now() - 86_400_000;
    const mine = (setsBy.get(client) ?? []).filter((t) => t > dayAgo);
    if (mine.length >= SETS_PER_DAY) return no(429, `this connection has opened ${SETS_PER_DAY} demo sets today, the most it may; the newest set is still there to use`);
    setsBy.set(client, [...mine, Date.now()]);
    if (setsBy.size > 5000) for (const [k, v] of setsBy) if (!v.some((t) => t > dayAgo)) setsBy.delete(k);
  }
  const letter = s.set.next || "A";
  const hashes: string[] = [];
  try {
    const left = BigInt(LETTERS.length - LETTERS.indexOf(letter));
    if (BigInt(s.credit) < left * DEMO_BOND) {
      if (!(await ensureBalance(l.address, 11n * GEN))) return no(503, NO_BALANCE);
      const dep = await sign("deposit", [], 10n * GEN);
      hashes.push(dep);
      const d = await follow(dep, 45_000);
      if (!d) return { status: 200, body: { ok: true, hashes, entered: "", set: s.set, note: "the demo lab is adding credit; the next step preregisters a study" } };
    }
    const reg = await sign("register", registerArgs(letter));
    hashes.push(reg);
    cached = null;
    const r = await follow(reg, 45_000);
    const set = r ? await currentSet(l.address) : s.set;
    return { status: 200, body: { ok: true, hashes, entered: r ? letter : "", set, note: r ? `study ${letter} is entered` : `study ${letter} is being entered` } };
  } catch {
    // Nothing of the error goes out: it is the network's, and it is not the visitor's business.
    return no(502, "Studio did not take the demo lab's transaction; try again in a minute");
  }
}

export type MoveAnswer = { ok: true; hash: string } | { ok: false; reason: string; retryAfter?: number };

/** POST /api/demo/self-report {study}: the lab self-reports study D's own page, on its own open D study. */
export async function selfReport(id: string): Promise<ServerAnswer<MoveAnswer>> {
  const fail = (status: number, reason: string, retryAfter?: number): ServerAnswer<MoveAnswer> => ({ status, body: retryAfter ? { ok: false, reason, retryAfter } : { ok: false, reason } });
  const s = await demoStatusNow();
  if (!s.online) return fail(503, "the demo lab is offline: " + s.reason);
  const lim = limiter.attempt("self:" + id, Date.now());
  if (!lim.ok) return fail(429, `the demo lab was asked about ${id} a moment ago; try again in ${lim.retryAfter} s`, lim.retryAfter);
  const l = lab()!;
  try {
    const study = await readStudy(id, { fresh: true });
    if (!study || demoLetterOf(study, l.address) !== "D") return fail(409, "the demo lab self-reports only its own demo study D");
    if (study.status !== "open" || !study.takingReadings) return fail(409, `${id} is not open for a reading now`);
    const url = pageUrl("d-vocab-texts.html");
    const read = await readAllReadings(id, { fresh: true });
    if (read.some((r) => r.url === url)) return fail(409, `${id} has already read that page; a page is read once per study`);
    if (await stillMoving()) return fail(409, "the demo lab is still waiting for its last transaction to be final; try again in a minute", 30);
    return { status: 200, body: { ok: true, hash: await sign("self_report", [id, url]) } };
  } catch {
    return fail(502, "Studio did not take the demo lab's transaction; try again in a minute");
  }
}
