/* Prereg against GenLayer Studio (chain 61999, Studio v0.123, GenVM v0.4), with throwaway accounts.
 *
 *   npm ci                                                          # genlayer-js 2.0.0 and viem 2.56.8, pinned
 *   node tests/on_chain/smoke.mjs <owner>/<repo> <commit>           # the whole run, about an hour
 *   RESUME=1 node tests/on_chain/smoke.mjs <owner>/<repo> <commit>  # continue a run that was cut off
 *   STATE=/some/dir/run.json ...                                    # the state file: keys, address, every step
 *
 * The validators read the fictional results pages from raw.githubusercontent.com, pinned to one commit, so every
 * node fetches the same bytes. Push the repository first and pass that commit; every study's results prefix is
 * https://raw.githubusercontent.com/<owner>/<repo>/<commit>/studies/. The script fetches every page itself before
 * it deploys anything and stops if one is not served exactly as it is in this checkout.
 *
 * Studio v0.123 charges fees: every deploy and write carries the distribution and deposit quoted by
 * estimateTransactionFees, and every transaction is checked for its status (FINALIZED) and its execution result
 * (FINISHED_WITH_RETURN, or FINISHED_WITH_ERROR where a refusal is the point). Five accounts the script generates
 * and funds with sim_fundAccount play the story; no key is ever printed:
 *   REGISTRY  deploys the register
 *   LAB       the researcher: preregisters five studies with a 1 GEN bond each (a challenge stakes 0.25 GEN)
 *   CHECK     a checker
 *   READER    a second checker, who appeals a faithful reading
 *   STRANGER  has no part in any study and tries what only the others may do
 *
 *   A  deploy; deposits (STRANGER's empty deposit is refused without raising); LAB preregisters P1 sleep (bright
 *      light), P2 tutoring (maths test), P3 walking (systolic pressure), P4 vocabulary (texts), P5 a second sleep
 *      study with the shortest window; STRANGER preregisters with no credit and LAB with the prefix https://
 *      alone: refused; STRANGER lapses P5 early: refused.
 *   B  LAB self-reports P4's results page: faithful (RN), pending for the appeal window. STRANGER self-reports P1,
 *      LAB challenges its own P1, CHECK names a page outside P1's prefix: refused before any fetch.
 *   C  CHECK challenges P1 with its paper: faithful (RN), pending. LAB may not appeal it; READER appeals it with a
 *      reason: upheld, READER's stake to LAB, P1 verified as preregistered. CHECK challenges P2: switched (DS);
 *      CHECK may not settle it early; LAB appeals: upheld, LAB's stake to CHECK, P2 flagged, 1 GEN to CHECK.
 *      CHECK challenges P3 with the register's "no results yet" page: unclear (UU), stake back at once; READER
 *      names the same page under another address: repeat; CHECK names the first address again: refused; CHECK
 *      challenges P3 with the results report: demoted (DN); LAB settles it at once, waiving its appeal: P3
 *      flagged, 0.5 GEN to CHECK.
 *   D  once P4's appeal window has passed, STRANGER settles it: verified. Once P5's window has passed, STRANGER
 *      lapses it: the bond back to LAB. The views read back, the deployed code compared with contracts/prereg.py
 *      byte for byte, the contract's balance against what it owes, every credit withdrawn, the contract left
 *      holding nothing, and every account's movement checked against the money table, less its own fees.
 *
 * A round no majority carried stores nothing and takes nothing, so the call is sent again and both transactions
 * are kept. Every id is read from the receipt of the call that made it.
 */
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { generatePrivateKey } from "viem/accounts";
import { getAddress } from "viem";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RPC = "https://studio.genlayer.com/api";
const EXPLORER = "https://explorer-studio.genlayer.com";
const STATE = process.env.STATE || join(tmpdir(), "prereg-smoke-state.json");
const RECORD = process.env.RECORD || STATE.replace(/\.json$/, "") + "-record.json";
const FILE = new URL("../../contracts/prereg.py", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toISOString().slice(11, 19);
const rpc = async (m, p) => {
  let last;
  for (let i = 0; i < 90; i++) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) });
      const j = await r.json();
      if (j.error && (j.error.code === -32029 || j.error.code === -32429 || r.status === 429)) { await sleep(((j.error.data?.retry_after_seconds) || 20) * 1000); continue; }
      if (j.error) { last = new Error(m + ": " + JSON.stringify(j.error).slice(0, 200)); await sleep(6000); continue; }
      return j.result;
    } catch (e) { last = e; await sleep(4000); }
  }
  throw last;
};
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${d ? "  - " + d : ""}`); return !!c; };
const GEN = 10n ** 18n;
const gen = (v) => (Number(v) / 1e18).toString();
const tally = (v) => `${v.agree} agree, ${v.disagree} disagree, ${v.idle} idle`;
const sha = (b) => createHash("sha256").update(b).digest("hex");
const big = (k, v) => (typeof v === "bigint" ? v.toString() : v);

// ---------- where the validators will read the source pages ----------
const REPO = String(process.argv[2] || process.env.REPO || "").trim();
const COMMIT = String(process.argv[3] || process.env.COMMIT || "").trim();
if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(REPO) || !/^[0-9a-f]{40}$/.test(COMMIT)) {
  console.log("usage: node tests/on_chain/smoke.mjs <owner>/<repo> <commit>   (the commit the studies/ folder was pushed in, 40 hex)");
  process.exit(2);
}
const PREFIX = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/studies/`;
const FILES = { a: "a-light-sleep.html", b: "b-tutoring-maths.html", cPending: "c-walking-pending.html", cMirror: "mirror/c-walking-pending.html", cResults: "c-walking-results.html", d: "d-vocab-texts.html" };
const PAGE = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, PREFIX + f]));
if (PREFIX.length > 120) { console.log(`${PREFIX} is longer than the contract's 120-character results prefix; use a shorter repository name.`); process.exit(2); }
for (const [name, address] of Object.entries(PAGE)) {
  const local = readFileSync(new URL("../../studies/" + FILES[name], import.meta.url), "utf8");
  let there = "";
  try { const r = await fetch(address); there = r.ok ? await r.text() : ""; } catch (e) { there = ""; }
  if (there !== local) { console.log(`${address}\ndoes not serve studies/${FILES[name]} as it is in this checkout. Push the repository and pass that commit.`); process.exit(2); }
}
// what every validator should fingerprint: the contract's _visible and _page_text
const visible = (text) => {
  const pieces = text.split("<");
  let out = pieces[0];
  for (const piece of pieces.slice(1)) {
    const close = piece.indexOf(">");
    if (close === -1) out += "<" + piece;
    else if (/^(script|style)/.test(piece.slice(0, 6).toLowerCase())) out += " ";
    else out += " " + piece.slice(close + 1);
  }
  return out;
};
const fpOf = (name) => sha(visible(readFileSync(new URL("../../studies/" + FILES[name], import.meta.url), "utf8")).slice(0, 32000).split(/\s+/).filter(Boolean).join(" "));

// ---------- state ----------
const st = existsSync(STATE) && process.env.RESUME ? JSON.parse(readFileSync(STATE, "utf8")) : {};
st.keys = st.keys || {}; st.steps = st.steps || {}; st.views = st.views || {}; st.order = st.order || []; st.ids = st.ids || {};
const SOURCE_SHA = sha(readFileSync(FILE));
if (st.source_sha256 && st.source_sha256 !== SOURCE_SHA) { console.log(`the state file ${STATE} belongs to a run of another contract file; start without RESUME, or name another STATE`); process.exit(2); }
if (st.commit && st.commit !== COMMIT) { console.log(`This saved run used commit ${st.commit}; continue it with that commit, or start without RESUME.`); process.exit(2); }
st.source_sha256 = SOURCE_SHA; st.commit = COMMIT; st.repo = REPO; st.prefix = PREFIX;
const save = () => {
  writeFileSync(STATE, JSON.stringify(st, big, 1));
  const { keys, ...shown } = st;       // the record carries no key
  writeFileSync(RECORD, JSON.stringify(shown, big, 1));
};
const ROLES = {
  registry: "REGISTRY, who deploys the register and would receive a self-reported breach's forfeit",
  lab: "LAB, the researcher who preregisters every study",
  check: "CHECK, a checker who challenges with the published pages",
  reader: "READER, a second checker, who appeals a faithful reading",
  stranger: "STRANGER, who has no part in any study",
};
for (const k of Object.keys(ROLES)) st.keys[k] = st.keys[k] || generatePrivateKey();
const acct = {}, client = {};
for (const k of Object.keys(ROLES)) { acct[k] = createAccount(st.keys[k]); client[k] = createClient({ chain: studionet, account: acct[k] }); }
const rd = createClient({ chain: studionet });
st.accounts = Object.fromEntries(Object.keys(ROLES).map((k) => [k, getAddress(acct[k].address)]));
save();

const need = (value, what) => {
  if (value === undefined || value === null || value === "") {
    ok(`the receipt carries ${what}`, false, "stopping: nothing after this step can be sent without it");
    st.checks = { pass, fail }; save();
    process.exit(1);
  }
  return value;
};

const balance = async (a) => BigInt(await rpc("eth_getBalance", [a, "latest"]) || "0x0");
const nonceOf = async (a) => Number(BigInt(await rpc("eth_getTransactionCount", [a, "latest"]) || "0x0"));
const fundOnce = async (k, whole) => {
  st.funded = st.funded || {};
  if (st.funded[k]) return;
  await rpc("sim_fundAccount", { account_address: getAddress(acct[k].address), amount: whole * 1e18 });
  for (let i = 0; i < 20 && (await balance(acct[k].address)) === 0n; i++) await sleep(3000);
  st.funded[k] = String(await balance(acct[k].address)); save();
};

// ---------- fees: quoted by the network for every transaction ----------
const feesFor = async (who) => {
  const q = await client[who].estimateTransactionFees();
  if (!q?.distribution || q.feeValue === undefined) throw new Error("the network gave no fee quote");
  return { distribution: q.distribution, ...(q.messageAllocations ? { messageAllocations: q.messageAllocations } : {}), feeValue: q.feeValue };
};

// ---------- transactions ----------
const errText = (e) => String(e?.details || e?.shortMessage || e?.cause?.message || e?.message || e);
const sendRaw = async (who, what, make) => {
  const addr = acct[who].address;
  for (let i = 0; ; i++) {
    const n0 = await nonceOf(addr);
    try { return await make(); } catch (e) {
      const text = errText(e);
      if (i >= 8) throw e;
      console.log(`      ${what} was not taken (${text.slice(0, 90)}); looking again in 20s`);
      await sleep(20000);
      if ((await nonceOf(addr)) > n0) {
        const list = await rpc("sim_getTransactionsForAddress", [addr]);
        const hit = (list || []).find((t) => String(t.from_address).toLowerCase() === addr.toLowerCase() && Number(t.nonce) === n0);
        if (hit?.hash) return hit.hash;
        throw new Error(what + " landed but its hash could not be read back");
      }
    }
  }
};
const countVotes = (t) => { let a = 0, d = 0, idl = 0; for (const k in (t.consensus_data?.votes || {})) { const v = t.consensus_data.votes[k]; if (v === "agree") a++; else if (v === "disagree") d++; else idl++; } return { agree: a, disagree: d, idle: idl }; };
const wait = async (tx) => {
  let stuck = 0;
  for (let i = 0; i < 900; i++) {
    await sleep(4000);
    const t = await rpc("eth_getTransactionByHash", [tx]);
    if (t?.status === "FINALIZED") {
      const lr = t.consensus_data?.leader_receipt, one = Array.isArray(lr) ? lr[0] : lr;
      let msg = "";
      try { msg = Buffer.from(one.result, "base64").toString("utf8").replace(/[^\x20-\x7e]/g, " ").trim(); } catch (e) {}
      const v = countVotes(t);
      return { tx, status: t.status, result: t.result_name || "", exec: t.txExecutionResultName || "", msg, votes: v, applied: v.agree * 2 > v.agree + v.disagree + v.idle, address: t.data?.contract_address || t.to_address || "", fee_deposit: String(t.fees?.deposit || "0") };
    }
    if (t?.status === "UNDETERMINED" && (stuck = stuck + 1) > 150) return { tx, status: "UNDETERMINED", result: t.result_name || "", exec: "", msg: "UNDETERMINED", votes: countVotes(t), applied: false, address: "", fee_deposit: "0" };
    if (t?.status === "CANCELED") return { tx, status: "CANCELED", result: "", exec: "", msg: "CANCELED", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
    if (i > 0 && i % 75 === 0) console.log(`      [${stamp()}] still ${t?.status || "unknown"} after ${Math.round(i * 4 / 60)} minutes: ${tx}`);
  }
  return { tx, status: "TIMEOUT", result: "", exec: "", msg: "TIMEOUT", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
};
const jsonOf = (msg) => { const b = String(msg).indexOf("{"); if (b === -1) return null; try { return JSON.parse(String(msg).slice(b)); } catch (e) { return null; } };

// What a step moved for its sender, fees aside, read off its own receipt: value it kept, value it returned, value
// a withdrawal paid out. Every payout of this contract goes to credit, so nobody but the sender moves in a step.
const contractDelta = (fn, value, j, exec) => {
  if (exec !== "FINISHED_WITH_RETURN") return 0n;   // a raised call takes nothing
  if (fn === "withdraw") return BigInt(j?.withdrawn || 0);
  if (j && j.ok === false) return -value + BigInt(j.returned || 0);
  return -value;
};

// One step: a signed transaction with fees, its status and execution result, its tally, what it returned, and the
// sender's balance before and after. The fee is what the balance moved beyond the receipt's own movement; it must
// be at least zero and at most the deposit the transaction carried. A balance that does not fit is read once more
// a few seconds later before it is failed: an emitted transfer can land a moment after the receipt.
const call = async (id, who, fn, args = [], opt = {}) => {
  const value = opt.value || 0n;
  if (!st.steps[id]) { st.steps[id] = { id, who, fn, args: args.map(String), value: String(value), tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    let r;
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, fn, () => client[who].writeContract({ address: st.contract, functionName: fn, args, ...(value ? { value } : {}), fees }));
        save();
      }
      r = await wait(rec.pending);
      const j = jsonOf(r.msg);
      const want = contractDelta(fn, value, j, r.exec);
      let after = await balance(acct[who].address);
      let charged = want - (after - BigInt(rec.before));
      if (charged < 0n || charged > BigInt(rec.fee_quote)) { await sleep(8000); after = await balance(acct[who].address); charged = want - (after - BigInt(rec.before)); }
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg, moved: String(want), fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} ${fn}(${args.map((x) => String(x).slice(-32)).join(", ")})${value ? " +" + gen(value) + " GEN" : ""}  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  fee ${gen(charged)}`);
      if (r.msg === "TIMEOUT" || rec.tries.length >= 4) break;
      if (!r.applied && ["challenge", "self_report", "appeal"].includes(fn)) { console.log("      the validators did not carry that round (" + tally(r.votes) + "), so nothing was stored; sending it again"); continue; }
      break;
    }
    rec.done = true; save();
  }
  const last = rec.tries[rec.tries.length - 1];
  return { ...last, j: jsonOf(last.msg), tries: rec.tries };
};
const done = (r) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_RETURN";
const feeOk = (r) => BigInt(r.fee) >= 0n && BigInt(r.fee) <= BigInt(r.fee_quote);
const refused = (r, words) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_ERROR" && r.msg.includes(words) && feeOk(r);
const votes = (r) => r.tries.map((t) => tally(t.votes)).join(", then ");

const deploy = async (id, who) => {
  if (!st.steps[id]) { st.steps[id] = { id, who, fn: "deploy prereg.py", args: [], value: "0", tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    const code = readFileSync(FILE, "utf8");
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, "deploy", () => client[who].deployContract({ code, args: [], leaderOnly: false, fees }));
        save();
      }
      const r = await wait(rec.pending);
      const charged = BigInt(rec.before) - (await balance(acct[who].address));
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg.slice(0, 300), moved: "0", fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.address = r.address; rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} deploy prereg.py  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  ${r.address}`);
      if (r.applied || r.msg === "TIMEOUT" || rec.tries.length >= 3) break;
    }
    rec.done = true; save();
  }
  return { address: rec.address, ...rec.tries[rec.tries.length - 1] };
};

// ---------- reads: paced, and made again on a 429 or on "Contract not found" ----------
let lastRead = 0;
const read = async (fn, args = []) => {
  for (let i = 0; i < 30; i++) {
    const gap = 3500 - (Date.now() - lastRead);
    if (gap > 0) await sleep(gap);
    lastRead = Date.now();
    try { return JSON.parse(String(await rd.readContract({ address: st.contract, functionName: fn, args }))); } catch (e) {
      if (i === 29) return { error: "VIEW ERROR " + fn + ": " + errText(e).slice(0, 100) };
      await sleep(/rate|429|limit/i.test(errText(e)) ? 25000 : 10000);
    }
  }
};
const seen = async (id, fn, args = []) => { if (!st.views[id]) { st.views[id] = { fn, args, at: stamp(), out: await read(fn, args) }; save(); } return st.views[id].out; };
const untilPast = async (cid, instant, what) => {
  for (;;) {
    const row = await read("study", [cid]);
    const now = Number(row.now > 0 ? row.now : Math.floor(Date.now() / 1000));
    const left = Number(instant) - now;
    if (left <= -5) return;
    console.log(`      [${stamp()}] waiting ${left + 20} s, by the chain clock, for ${what}`);
    await sleep((left + 20) * 1000);
  }
};

// ---------- the demonstration: the same studies and pages as tests/test_pure.py ----------
const STUDY = {
  A: ["Morning bright light and sleep onset in night-shift nurses", "Sleep onset latency in the first day-sleep after a night shift", "Wrist actigraphy, minutes from lights-out to sleep onset", "30 minutes of 10,000 lux bright light at shift end versus a dim red-light control", "Week 6"],
  B: ["Cross-age peer tutoring and Year 8 mathematics attainment", "Score on the end-of-year standardised mathematics test", "Scaled score on the Northfield Year 8 Mathematics Assessment", "Weekly cross-age peer tutoring versus usual classroom teaching", "9 months after randomisation"],
  C: ["Community walking groups and blood pressure in adults over 65", "Systolic blood pressure", "Seated clinic measurement, mean of three readings with a validated automatic cuff", "Twice-weekly led walking group versus an advice leaflet about walking", "12 weeks"],
  D: ["Daily text-message prompts and Spanish vocabulary in adult learners", "Number of the 60 target words correctly recalled", "Cued recall test scored by a marker blind to group", "Daily spaced text-message prompts versus a weekly email word list", "8 weeks"],
  E: ["Standing desks and afternoon attention in office workers", "Errors on a sustained attention task in the afternoon", "Sustained Attention to Response Task, commission errors", "Sit-stand desk versus a standard desk", "Week 4"],
};
const BOND = GEN, STAKE = GEN / 4n, WINDOW = 14400, WINDOW_E = 1800;
const DEP = { lab: 6n * GEN, check: 2n * GEN, reader: GEN };

await fundOnce("registry", 1); await fundOnce("lab", 8); await fundOnce("check", 3); await fundOnce("reader", 2); await fundOnce("stranger", 1);
if (!st.start) { st.start = {}; for (const k of Object.keys(ROLES)) st.start[k] = String(await balance(acct[k].address)); st.started = new Date().toISOString(); save(); }
console.log(`[${stamp()}] ${Object.keys(ROLES).map((k) => k.toUpperCase().padEnd(9) + st.accounts[k] + "  " + ROLES[k]).join("\n           ")}\n           results prefix ${PREFIX}`);
const policy = await client.registry.estimateTransactionFees();
ok("the network charges fees (Studio v0.123), and quotes a deposit for every transaction", policy?.policy?.enabled === true && BigInt(policy.feeValue) > 0n, `fee deposit quoted ${gen(policy.feeValue)} GEN`);

// ================================================================ A
console.log(`\n[${stamp()}] ---- A: deploy, credit, five preregistrations`);
const dep = await deploy("deploy", "registry");
st.contract = need(dep.address, "the contract address"); save();
ok("REGISTRY deploys prereg.py, with fees: FINALIZED and FINISHED_WITH_RETURN", dep.status === "FINALIZED" && dep.exec === "FINISHED_WITH_RETURN", `${dep.tx}  ${tally(dep.votes)}  ${st.contract}`);
for (const who of ["lab", "check", "reader"]) {
  const r = await call("deposit_" + who, who, "deposit", [], { value: DEP[who] });
  ok(`${who.toUpperCase()} deposits ${gen(DEP[who])} GEN of credit`, done(r) && r.j?.ok === true && r.j?.credit === String(DEP[who]) && feeOk(r), `${votes(r)}  fee ${gen(r.fee)}`);
}
{
  const z = await call("depositZero", "stranger", "deposit", []);
  ok("STRANGER deposits nothing: refused with ok false, the payable call does not raise", done(z) && z.j?.ok === false && feeOk(z), `${votes(z)}  ${z.msg.slice(0, 100)}`);
}
const ids = st.ids;
for (const [key, id, window] of [["A", "P1", WINDOW], ["B", "P2", WINDOW], ["C", "P3", WINDOW], ["D", "P4", WINDOW], ["E", "P5", WINDOW_E]]) {
  const r = await call("register" + key, "lab", "register", [...STUDY[key], PREFIX, BOND, window]);
  ids[key] = need(r.j?.study, "the id of study " + key); if (key === "E") ids.Ecloses = r.j?.closes_at; save();
  ok(`LAB preregisters ${ids[key]} "${STUDY[key][0]}": primary outcome "${STUDY[key][1]}", bond 1 GEN, stake 0.25`, done(r) && r.j?.ok === true && r.j?.study === id && r.j?.bond === String(BOND) && r.j?.stake === String(STAKE) && r.j?.closes_at === r.j?.registered_at + window && feeOk(r), `${votes(r)}  ${r.msg.slice(0, 140)}`);
}
{
  const broke = await call("registerBroke", "stranger", "register", [...STUDY.A, PREFIX, BOND, WINDOW]);
  ok("STRANGER preregisters with no credit: refused", refused(broke, "deposit() first"), `${votes(broke)}  ${broke.msg.slice(0, 120)}`);
  const open = await call("registerOpenPrefix", "lab", "register", [...STUDY.A, "https://", BOND, WINDOW]);
  ok("LAB preregisters with the results prefix https:// alone: refused, a prefix names the venue's host", refused(open, "names the lowercase host"), `${votes(open)}  ${open.msg.slice(0, 120)}`);
  const early = await call("lapseEarly", "stranger", "lapse", [ids.E]);
  ok(`STRANGER lapses ${ids.E} before its window ends: refused`, refused(early, "runs until"), `${votes(early)}  ${early.msg.slice(0, 120)}`);
}

// ================================================================ B
console.log(`\n[${stamp()}] ---- B: a self-report, and three refusals before any fetch`);
{
  const r = await call("selfD", "lab", "self_report", [ids.D, PAGE.d]);
  ids.RD = r.j?.reading; ids.RDend = r.j?.appeal_end; save();
  ok(`LAB self-reports ${ids.D}'s results page: faithful (RN), pending for its appeal window, no stake`, done(r) && r.applied && r.j?.outcome === "faithful" && r.j?.mask === "RN" && r.j?.state === "pending" && r.j?.stake_held === "0" && r.j?.fp === fpOf("d") && feeOk(r), `${votes(r)}  ${JSON.stringify({ reading: r.j?.reading, mask: r.j?.mask, fp: r.j?.fp })}`);
  const s1 = await call("strangerSelf", "stranger", "self_report", [ids.A, PAGE.a]);
  ok(`STRANGER self-reports ${ids.A}: refused, only the researcher may`, refused(s1, "only the researcher of"), `${votes(s1)}  ${s1.msg.slice(0, 120)}`);
  const s2 = await call("labChallenge", "lab", "challenge", [ids.A, PAGE.a]);
  ok(`LAB challenges its own ${ids.A}: refused`, refused(s2, "may not challenge its own study"), `${votes(s2)}  ${s2.msg.slice(0, 120)}`);
  const s3 = await call("offPrefix", "check", "challenge", [ids.A, "https://journal.example/sleep-nurses.html"]);
  ok(`CHECK names a page outside ${ids.A}'s results prefix: refused`, refused(s3, "are pages under"), `${votes(s3)}  ${s3.msg.slice(0, 120)}`);
}

// ================================================================ C
console.log(`\n[${stamp()}] ---- C: challenges, appeals, every outcome`);
{
  const a = await call("challengeA", "check", "challenge", [ids.A, PAGE.a]);
  ids.RA = a.j?.reading; save();
  ok(`CHECK challenges ${ids.A} with its paper: faithful (RN), pending, 0.25 GEN stake held`, done(a) && a.applied && a.j?.outcome === "faithful" && a.j?.mask === "RN" && a.j?.stake_held === String(STAKE) && a.j?.fp === fpOf("a") && feeOk(a), `${votes(a)}  ${JSON.stringify({ reading: a.j?.reading, mask: a.j?.mask, fp: a.j?.fp })}`);
  const no = await call("labAppealA", "lab", "appeal", [ids.RA, "I agree with this reading of the paper"]);
  ok(`LAB may not appeal ${ids.RA}, a reading that went for it`, refused(no, "only someone else may appeal a faithful reading"), `${votes(no)}  ${no.msg.slice(0, 120)}`);
  const ap = await call("readerAppealA", "reader", "appeal", [ids.RA, "The paper treats daytime sleepiness on the Karolinska scale as its main result"]);
  ok(`READER appeals ${ids.RA}: upheld, READER's 0.25 GEN to LAB, ${ids.A} verified as preregistered`, done(ap) && ap.applied && ap.j?.result === "upheld" && ap.j?.final === "faithful" && ap.j?.status === "verified" && ap.j?.appeal_bond_to === st.accounts.lab.toLowerCase() && feeOk(ap), `${votes(ap)}  ${JSON.stringify({ mask: ap.j?.mask, result: ap.j?.result, status: ap.j?.status })}`);

  const b = await call("challengeB", "check", "challenge", [ids.B, PAGE.b]);
  ids.RB = b.j?.reading; save();
  ok(`CHECK challenges ${ids.B}: switched (DS), the confidence scale named primary in place of the test score`, done(b) && b.applied && b.j?.outcome === "switched" && b.j?.mask === "DS" && b.j?.fp === fpOf("b") && feeOk(b), `${votes(b)}  ${JSON.stringify({ reading: b.j?.reading, mask: b.j?.mask, fp: b.j?.fp })}`);
  const early = await call("checkSettleB", "check", "settle", [ids.RB]);
  ok(`CHECK settles ${ids.RB} inside its appeal window: refused, only the researcher may waive`, refused(early, "only the researcher may settle it"), `${votes(early)}  ${early.msg.slice(0, 120)}`);
  const bp = await call("labAppealB", "lab", "appeal", [ids.RB, "Maths confidence was the main aim of the trial from the start"]);
  ok(`LAB appeals ${ids.RB}: upheld, LAB's 0.25 GEN to CHECK, ${ids.B} flagged, the 1 GEN bond to CHECK`, done(bp) && bp.applied && bp.j?.result === "upheld" && bp.j?.final === "switched" && bp.j?.status === "switched" && bp.j?.forfeit === String(BOND) && bp.j?.forfeit_to === st.accounts.check.toLowerCase() && bp.j?.appeal_bond_to === st.accounts.check.toLowerCase() && feeOk(bp), `${votes(bp)}  ${JSON.stringify({ mask: bp.j?.mask, result: bp.j?.result, forfeit: bp.j?.forfeit })}`);

  const u = await call("challengeCpending", "check", "challenge", [ids.C, PAGE.cPending]);
  ok(`CHECK challenges ${ids.C} with the register's "no results yet" page: unclear (UU), the stake back at once, ${ids.C} still open`, done(u) && u.applied && u.j?.outcome === "unclear" && u.j?.state === "settled" && u.j?.status === "open" && u.j?.fp === fpOf("cPending") && feeOk(u), `${votes(u)}  ${JSON.stringify({ reading: u.j?.reading, mask: u.j?.mask })}`);
  ids.RCu = u.j?.reading; save();
  const rep = await call("challengeCmirror", "reader", "challenge", [ids.C, PAGE.cMirror]);
  ok(`READER names the same page under another address: repeat of ${ids.RCu}, nothing judged anew, the stake back`, done(rep) && rep.applied && rep.j?.outcome === "repeat" && rep.j?.copy_of === ids.RCu && rep.j?.status === "open" && feeOk(rep), `${votes(rep)}  ${JSON.stringify({ reading: rep.j?.reading, copy_of: rep.j?.copy_of })}`);
  const twice = await call("challengeCagain", "check", "challenge", [ids.C, PAGE.cPending]);
  ok(`CHECK names the first address again: refused, a page is read once per study`, refused(twice, "already read for " + ids.C), `${votes(twice)}  ${twice.msg.slice(0, 120)}`);
  const d = await call("challengeCresults", "check", "challenge", [ids.C, PAGE.cResults]);
  ids.RC = d.j?.reading; save();
  ok(`CHECK challenges ${ids.C} with the results report: demoted (DN), systolic pressure only among the secondary outcomes`, done(d) && d.applied && d.j?.outcome === "demoted" && d.j?.mask === "DN" && d.j?.fp === fpOf("cResults") && feeOk(d), `${votes(d)}  ${JSON.stringify({ reading: d.j?.reading, mask: d.j?.mask })}`);
  const w = await call("labWaiveC", "lab", "settle", [ids.RC]);
  ok(`LAB settles ${ids.RC} at once, waiving its appeal: ${ids.C} flagged, 0.5 GEN to CHECK and 0.5 back to LAB`, done(w) && w.j?.settled_by === "waived" && w.j?.status === "demoted" && w.j?.forfeit === String(BOND / 2n) && feeOk(w), `${votes(w)}  ${w.msg.slice(0, 160)}`);
}

// ================================================================ D
console.log(`\n[${stamp()}] ---- D: the windows, the views, the code, the money`);
{
  if (!st.steps.settleD?.done) await untilPast(ids.D, Number(ids.RDend || 0), `${ids.RD}'s appeal window to close`);
  const s = await call("settleD", "stranger", "settle", [ids.RD]);
  ok(`STRANGER settles ${ids.RD} after its appeal window: ${ids.D} verified, the bond back to LAB`, done(s) && s.j?.settled_by === "window" && s.j?.status === "verified" && s.j?.forfeit === "0" && feeOk(s), `${votes(s)}  ${s.msg.slice(0, 160)}`);
  if (!st.steps.lapseE?.done) await untilPast(ids.E, Number(ids.Ecloses || 0), `${ids.E}'s window to close`);
  const l = await call("lapseE", "stranger", "lapse", [ids.E]);
  ok(`STRANGER lapses ${ids.E} after its window: no verdict, the 1 GEN bond back to LAB`, done(l) && l.j?.status === "lapsed" && l.j?.returned === String(BOND) && feeOk(l), `${votes(l)}  ${l.msg.slice(0, 160)}`);

  const want = { A: "verified", B: "switched", C: "demoted", D: "verified", E: "lapsed" };
  for (const k of Object.keys(want)) {
    const row = await seen("study" + k, "study", [ids[k]]);
    ok(`study(${ids[k]}): ${want[k]}`, row.status === want[k] && row.primary_outcome === STUDY[k][1], JSON.stringify({ status: row.status, readings: row.readings, page_sha256: row.page_sha256 }));
  }
  const mA = await seen("markA", "mark", [ids.A]);
  ok(`mark(${ids.A}): verified, bound to the sha256 of the paper's text`, mA.verified === true && mA.flagged === false && mA.page_sha256 === fpOf("a") && mA.page_url === PAGE.a, JSON.stringify(mA));
  const mB = await seen("markB", "mark", [ids.B]);
  ok(`mark(${ids.B}): flagged, outcome switched`, mB.flagged === true && mB.status === "switched" && mB.page_sha256 === fpOf("b"), JSON.stringify(mB));
  const rc = await seen("readingsC", "readings_of", [ids.C, 0, 20]);
  ok(`readings_of(${ids.C}): unclear, repeat, demoted`, rc.total === 3 && (rc.rows || []).map((r) => r.final).join(",") === "unclear,repeat,demoted", JSON.stringify((rc.rows || []).map((r) => [r.reading, r.final, r.mask])));
  const stats = await seen("stats", "stats", []);
  ok("stats(): five studies, two verified, one switched, one demoted, one lapsed, six readings, two appeals, nothing held", stats.studies === 5 && stats.verified === 2 && stats.switched === 1 && stats.demoted === 1 && stats.lapsed === 1 && stats.readings === 6 && stats.unclear === 1 && stats.repeats === 1 && stats.appeals === 2 && stats.overturned === 0 && stats.refused_payments === 1 && stats.held === "0", JSON.stringify(stats));
  const rules = await seen("rules", "rules", []);
  ok("rules(): both questions word for word and the outcome table", rules.questions?.primary === "Does the PAGE report the PREREGISTERED primary outcome as the study's primary outcome? Answer reported_primary, demoted_or_missing or unclear." && rules.questions?.switch === "Does the PAGE present an outcome other than the PREREGISTERED primary outcome as the study's primary outcome? Answer switched, not_switched or unclear." && rules.outcomes?.faithful === "RN" && String(rules.compared).includes("exact equality"), Object.keys(rules).join(","));

  const file = readFileSync(FILE);
  const chain = Buffer.from(String(await rpc("gen_getContractCode", [st.contract])), "base64");
  st.code = { address: st.contract, bytes: chain.length, sha256: sha(chain), file_bytes: file.length, file_sha256: sha(file), identical: Buffer.compare(chain, file) === 0 };
  save();
  ok(`the code deployed at ${st.contract} is byte for byte contracts/prereg.py`, st.code.identical, `${chain.length} bytes, sha256 ${st.code.sha256}`);

  const owedBefore = await read("stats", []);
  let held = await balance(st.contract);
  if (String(held) !== owedBefore.balance_owed) { await sleep(8000); held = await balance(st.contract); }
  ok("before the withdrawals the contract holds exactly what it owes: every credit, nothing held", String(held) === owedBefore.balance_owed && owedBefore.held === "0", `${gen(held)} GEN held, ${gen(owedBefore.balance_owed)} owed`);

  // each one's credit: its deposit, plus what the verdicts and appeals moved to it, less what they moved away
  const CREDIT = { lab: DEP.lab + STAKE - BOND - BOND / 2n, check: DEP.check + BOND + BOND / 2n, reader: DEP.reader - STAKE };
  for (const who of ["lab", "check", "reader"]) {
    const r = await call("withdraw_" + who, who, "withdraw", []);
    ok(`${who.toUpperCase()} withdraws its ${gen(CREDIT[who])} GEN of credit`, done(r) && r.j?.withdrawn === String(CREDIT[who]) && feeOk(r), `${votes(r)}  fee ${gen(r.fee)}`);
  }
  const none = await call("withdraw_stranger", "stranger", "withdraw", []);
  ok("STRANGER withdraws with no credit: refused", refused(none, "holds no free credit"), `${votes(none)}  ${none.msg.slice(0, 100)}`);
  const owed = await read("stats", []);
  held = await balance(st.contract);
  if (held !== 0n) { await sleep(8000); held = await balance(st.contract); }
  ok("the contract ends holding nothing and owing nothing", held === 0n && owed.balance_owed === "0" && owed.credit === "0", `${held} held, ${owed.balance_owed} owed`);

  st.end = {}; for (const k of Object.keys(ROLES)) st.end[k] = String(await balance(acct[k].address));
  st.ended = new Date().toISOString(); save();
  const table = {}, fees = {};
  for (const k of Object.keys(ROLES)) { table[k] = 0n; fees[k] = 0n; }
  for (const id of st.order) { const s = st.steps[id]; for (const t of s.tries) { table[s.who] += BigInt(t.moved); fees[s.who] += BigInt(t.fee); } }
  const WANT = { registry: 0n, lab: STAKE - BOND - BOND / 2n, check: BOND + BOND / 2n, reader: -STAKE, stranger: 0n };
  st.money = Object.fromEntries(Object.keys(ROLES).map((k) => [k, { moved: String(table[k]), fees: String(fees[k]), net: String(BigInt(st.end[k]) - BigInt(st.start[k])) }])); save();
  ok("the money table: LAB -1.25 GEN, CHECK +1.5, READER -0.25, REGISTRY 0, STRANGER 0, each less only the fees its own transactions were charged",
    Object.keys(ROLES).every((k) => table[k] === WANT[k] && BigInt(st.end[k]) - BigInt(st.start[k]) === table[k] - fees[k]),
    Object.keys(ROLES).map((k) => `${k.toUpperCase()} ${gen(table[k])} (fees ${gen(fees[k])})`).join("  "));
}

st.checks = { pass, fail }; save();
console.log(`\n${pass} passed, ${fail} failed`);
console.log(`Prereg: ${st.contract}  ${EXPLORER}/address/${st.contract}`);
console.log("transactions:", st.order.reduce((n, id) => n + st.steps[id].tries.length, 0), "in", st.order.length, "steps; sent a second time:", st.order.filter((id) => st.steps[id].tries.length > 1).join(", ") || "none");
for (const id of st.order) { const s = st.steps[id], j = jsonOf(s.tries.at(-1)?.msg || ""); if (["challenge", "self_report", "appeal"].includes(s.fn) && j?.mask) console.log(`${id.padEnd(18)} ${s.tries.map((t) => t.tx + " " + tally(t.votes)).join(" | ")}  ${j.outcome || j.result} ${j.mask}${j.fp ? "  fp " + j.fp.slice(0, 16) : ""}`); }
console.log("record:", RECORD.split("/").pop(), "(next to the state file; it carries no key)");
process.exit(fail ? 1 : 0);
