// The fee quote every write carries, and when a transaction counts as done (Studio v0.123: FINALIZED and an
// execution result), with no network.
import test from "node:test";
import assert from "node:assert/strict";

import { EXECUTION_DONE, FEE_NOTE, FEE_TIMEUNITS, NO_FEE_QUOTE, quoteFees } from "../../lib/fees.ts";
import { decodeTx, isDone } from "../../lib/rpc.ts";

test("the fee quote asks with 600 time units each way and passes Studio's distribution and value through", async () => {
  const asked = [];
  const client = { estimateTransactionFees: async (a) => (asked.push(a), { policy: { enabled: true }, distribution: { leader: 1 }, feeValue: 10n ** 17n }) };
  const fees = await quoteFees(client, async () => {});
  assert.deepEqual(fees, { distribution: { leader: 1 }, feeValue: 10n ** 17n });
  assert.equal(FEE_TIMEUNITS, 600n);
  assert.deepEqual(asked, [{ leaderTimeunitsAllocation: 600n, validatorTimeunitsAllocation: 600n }]);
});

test("a missing or empty quote is asked three times, then refused, never invented", async () => {
  let n = 0;
  const bad = { estimateTransactionFees: async () => (n++, { policy: { enabled: true }, distribution: null, feeValue: 0n }) };
  await assert.rejects(quoteFees(bad, async () => {}), new RegExp(NO_FEE_QUOTE.slice(0, 30)));
  assert.equal(n, 3);
  let m = 0;
  const flaky = { estimateTransactionFees: async () => { if (m++ === 0) throw new Error("rate"); return { policy: { enabled: true }, distribution: {}, feeValue: 5n }; } };
  assert.equal((await quoteFees(flaky, async () => {})).feeValue, 5n);
  assert.match(FEE_NOTE, /0\.1 GEN/);
});

const b64 = (s) => Buffer.from(s).toString("base64");
const tx = (over) => ({ status: "FINALIZED", consensus_data: { votes: { a: "agree", b: "agree", c: "agree", d: "disagree", e: "idle" }, leader_receipt: { result: b64('\x00{"ok": true, "outcome": "switched", "mask": "DS"}') } }, ...over });

test("done means FINALIZED with an execution result, or cancelled, or undetermined", () => {
  assert.ok(EXECUTION_DONE.has("FINISHED_WITH_RETURN") && EXECUTION_DONE.has("FINISHED_WITH_ERROR"));
  const ret = decodeTx(tx({ txExecutionResultName: "FINISHED_WITH_RETURN" }));
  assert.equal(isDone(ret), true);
  assert.equal(ret.result.outcome, "switched");
  assert.equal(ret.applied, true);
  assert.equal(isDone(decodeTx(tx({ status: "ACCEPTED", txExecutionResultName: "FINISHED_WITH_RETURN" }))), false);
  assert.equal(isDone(decodeTx({ status: "FINALIZED" })), false, "FINALIZED alone, with no execution result, is not done yet");
  const err = decodeTx(tx({ txExecutionResultName: "FINISHED_WITH_ERROR" }));
  assert.equal(isDone(err), true);
  assert.equal(err.exec, "ERROR");
  assert.equal(isDone(decodeTx({ status: "CANCELED" })), true);
  const split = decodeTx({ status: "FINALIZED", consensus_data: { votes: { a: "agree", b: "disagree", c: "disagree" } } });
  assert.equal(split.undetermined, true);
  assert.equal(isDone(split), true);
  assert.equal(isDone(decodeTx({ status: 6 })), true, "UNDETERMINED by number");
});
