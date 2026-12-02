// The words: the mask, who got what, and the five lines every wait answers, for every phase and every role.
import test from "node:test";
import assert from "node:assert/strict";

import { actionsFor, phaseOf, roleOf, sendingGuide, demoOpenGuide, studyGuide } from "../../lib/guide.ts";
import { maskWords, moneyLines, namer, STAMP, OUTCOME_LINE } from "../../lib/words.ts";
import { gen, parseGen, span } from "../../lib/format.ts";
import { GEN, LAB, ME, OTHER, REGISTRY, reading, study } from "./fixture.mjs";

const full = (g) => ["now", "time", "need", "leave", "money"].every((k) => typeof g[k] === "string" && g[k].length > 8);
const name = namer({ me: ME, researcher: LAB, registry: REGISTRY });

test("the mask in words: one line per question, U never read as a breach", () => {
  assert.match(maskWords("RN").primary, /reported as the primary outcome/);
  assert.match(maskWords("RN").switch, /no other outcome/);
  assert.match(maskWords("DS").switch, /another outcome presented as primary/);
  assert.match(maskWords("UU").primary, /not settled/);
  assert.equal(maskWords("").primary, "no answer recorded");
  for (const s of Object.keys(STAMP)) assert.ok(STAMP[s].text.length > 3);
  assert.equal(STAMP.verified.text, "As preregistered");
  assert.equal(STAMP.switched.text, "Outcome switched");
  for (const o of ["faithful", "switched", "demoted", "unclear", "repeat"]) assert.ok(OUTCOME_LINE[o].endsWith("."));
});

const CASES = {
  open: [study(), null, 1500],
  closed: [study(), null, 1000 + 21600 + 5],
  appeal_faithful: [study({ status: "pending", current: "R3" }), reading(), 2100],
  appeal_switched: [study({ status: "pending", current: "R3" }), reading({ mask: "DS", outcome: "switched", may_appeal: "the researcher" }), 2100],
  settle: [study({ status: "pending", current: "R3" }), reading(), 3000],
  verified: [study({ status: "verified", current: "R3" }), reading({ state: "settled", final: "faithful", settled_by: "window" }), 3000],
  lapsed: [study({ status: "lapsed" }), null, 30000],
};

test("every phase is reached, and every role gets all five lines", () => {
  const seen = new Set();
  for (const [label, [s, r, now]] of Object.entries(CASES)) {
    seen.add(phaseOf(s, r, now));
    for (const me of ["", LAB, ME, OTHER]) assert.ok(full(studyGuide(s, r, me, now)), `${label} as ${me || "guest"}`);
  }
  assert.deepEqual([...seen].sort(), ["appeal", "closed", "final", "open", "settle"]);
  for (const k of ["wallet", "judged", "plain"]) assert.ok(full(sendingGuide(k, String(GEN / 4n))));
  assert.ok(full(demoOpenGuide(2)));
  assert.match(sendingGuide("judged", String(GEN / 4n)).money, /never taken/);
  assert.match(sendingGuide("wallet").need, /^Yes/);
});

test("the guide tells exactly the side a reading went against that it may appeal", () => {
  const [s, r, now] = CASES.appeal_faithful;
  assert.equal(roleOf(s, r, ME), "checker");
  assert.match(studyGuide(s, r, LAB, now).need, /cannot be appealed by the researcher/);
  assert.match(studyGuide(s, r, OTHER, now).need, /appeal now/);
  assert.match(studyGuide(s, r, ME, now).time, /13 min 20 s/);
  const [s2, r2] = CASES.appeal_switched;
  assert.match(studyGuide(s2, r2, LAB, now).need, /Appeal now/);
  assert.match(studyGuide(s2, r2, ME, now).need, /Only the researcher/);
});

test("actions per role follow the contract: who challenges, self-reports, appeals, settles and lapses", () => {
  const keys = (s, r, me, now, c = GEN) => actionsFor(s, r, me, now, c).map((a) => `${a.key}:${a.ok}`);
  const [o] = CASES.open;
  assert.deepEqual(keys(o, null, LAB, 1500), ["self_report:true"]);
  assert.deepEqual(keys(o, null, ME, 1500), ["challenge:true"]);
  assert.deepEqual(keys(o, null, ME, 1500, 0n), ["challenge:false"]);
  assert.deepEqual(keys(o, null, "", 1500), ["challenge:false"]);
  assert.deepEqual(keys(o, null, ME, 30000), ["lapse:true"]);
  const [s, r] = CASES.appeal_faithful;
  assert.deepEqual(keys(s, r, LAB, 2100), [], "the researcher may neither appeal nor settle a faithful reading early");
  assert.deepEqual(keys(s, r, OTHER, 2100), ["appeal:true"]);
  const [s2, r2] = CASES.appeal_switched;
  assert.deepEqual(keys(s2, r2, LAB, 2100), ["appeal:true", "settle:true"]);
  assert.deepEqual(keys(s2, r2, ME, 2100), []);
  assert.deepEqual(keys(s, r, OTHER, 3000), ["settle:true"]);
  assert.deepEqual(keys(...CASES.verified.slice(0, 2), ME, 3000), []);
});

test("who got what, for every way a reading ends", () => {
  const s = study();
  assert.match(moneyLines(reading(), s, name)[0], /Held by the register.*bond of 1 GEN, and your stake of 0.25 GEN/);
  const immediate = moneyLines(reading({ state: "settled", outcome: "unclear", mask: "UU", final: "unclear", settled_by: "immediate" }), s, name);
  assert.match(immediate[0], /Nothing moved/);
  const faithful = moneyLines(reading({ state: "settled", final: "faithful", settled_by: "window" }), s, name).join(" ");
  assert.match(faithful, /bond of 1 GEN went back to the researcher/);
  assert.match(faithful, /Your stake of 0.25 GEN went to the researcher/);
  const switched = moneyLines(reading({ state: "settled", mask: "DS", outcome: "switched", final: "switched", forfeit: String(GEN), forfeit_to: ME, settled_by: "window" }), s, name).join(" ");
  assert.match(switched, /1 GEN of the bond went to you/);
  assert.match(switched, /Your stake of 0.25 GEN came back/);
  const demoted = moneyLines(reading({ state: "settled", mask: "DN", outcome: "demoted", final: "demoted", forfeit: String(GEN / 2n), forfeit_to: ME, settled_by: "waived" }), s, name).join(" ");
  assert.match(demoted, /0.5 GEN of the bond went to you/);
  assert.match(demoted, /other 0.5 GEN of the bond went back to the researcher/);
  const upheld = moneyLines(reading({ state: "settled", final: "faithful", settled_by: "appeal", appellant: OTHER, appeal_result: "upheld", appeal_bond_to: LAB, appeal_outcome: "faithful", appeal_mask: "RN" }), s, name).join(" ");
  assert.match(upheld, /appeal was upheld against 0x3333…3333: its stake of 0.25 GEN went to the researcher/);
  const self = moneyLines(reading({ kind: "self_report", by: LAB, state: "settled", mask: "DS", outcome: "switched", final: "switched", forfeit: String(GEN), forfeit_to: REGISTRY, settled_by: "window" }), s, name).join(" ");
  assert.match(self, /1 GEN of the bond went to the registry/);
  assert.doesNotMatch(self, /stake/);
});

test("amounts and spans read the way a person says them", () => {
  assert.equal(gen(GEN / 4n), "0.25 GEN");
  assert.equal(gen("1500000000000000000"), "1.5 GEN");
  assert.equal(parseGen("1.5"), (3n * GEN) / 2n);
  assert.equal(parseGen("0"), null);
  assert.equal(parseGen("1e3"), null);
  assert.equal(span(899), "14 min 59 s");
  assert.equal(span(21600), "6 h 0 min");
});
