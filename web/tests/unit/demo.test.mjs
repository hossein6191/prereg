// The demo lab with no network: the forgiving key reader and the derived lab, the four studies word for word
// against the smoke run, the newest set, and the input rules mirrored from the contract.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { BAD_KEY, NO_KEY, cleanKey, deriveLab, keyProblem } from "../../lib/demo-key.ts";
import { DEMO_PAGES, DEMO_PREFIX, DEMO_WINDOW, LETTERS, STUDY, demoLetterOf, newestSet, registerArgs } from "../../lib/demo-script.ts";
import { lineProblem, prefixProblem, rulesProblem, underRule, urlProblem, SIZES } from "../../lib/check.ts";
import { mapDemoStatus } from "../../lib/demo-client.ts";
import { LAB, study } from "./fixture.mjs";

const K = "ab".repeat(32);

test("the key reader forgives how a key is pasted and never repeats it", () => {
  for (const p of [K, "0x" + K, "0X" + K.toUpperCase(), `"0x${K}"`, ` 0x${K}\n`]) {
    assert.equal(keyProblem(p), "");
    assert.equal(cleanKey(p), "0x" + K);
  }
  assert.equal(keyProblem(undefined), NO_KEY);
  assert.equal(keyProblem("0x12"), BAD_KEY);
  assert.ok(!BAD_KEY.includes(K));
  const a = deriveLab(K), b = deriveLab(`'0x${K.toUpperCase()}'`);
  assert.ok(a && b && a.address === b.address && /^0x[0-9a-f]{40}$/.test(a.address));
  assert.notEqual(a.key, "0x" + K, "the lab signs with a derived key, never the secret itself");
  assert.equal(deriveLab(""), null);
});

test("the demo studies are the smoke run's, word for word, with the pinned prefix and a six-hour window", () => {
  const smoke = readFileSync(new URL("../../../tests/on_chain/smoke.mjs", import.meta.url), "utf8");
  for (const l of LETTERS) for (const field of STUDY[l]) assert.ok(smoke.includes(JSON.stringify(field)), `${l}: ${field}`);
  assert.equal(DEMO_PREFIX, "https://raw.githubusercontent.com/hossein6191/prereg/8a6fae09dcaac4d221f4a2471f5d0f5b874dbbc4/studies/");
  assert.deepEqual(registerArgs("B").slice(5), [DEMO_PREFIX, String(10n ** 18n), DEMO_WINDOW]);
  assert.equal(DEMO_WINDOW, 21600);
  assert.deepEqual(DEMO_PAGES.C.map((p) => p.expect), ["unclear", "repeat", "demoted"]);
  assert.equal(DEMO_PAGES.B[0].expect, "switched");
  for (const l of LETTERS) for (const p of DEMO_PAGES[l]) assert.ok(readFileSync(new URL(`../../../studies/${p.file}`, import.meta.url)).length > 100);
});

const demo = (l, id) => study({ study: id, title: STUDY[l][0], primary_outcome: STUDY[l][1], measure: STUDY[l][2], comparison: STUDY[l][3], time_point: STUDY[l][4], results_prefix: DEMO_PREFIX });

test("the newest set: complete, half entered, or none", () => {
  assert.equal(demoLetterOf(demo("C", "P3"), LAB), "C");
  assert.equal(demoLetterOf(demo("C", "P3"), "0x" + "9".repeat(40)), "");
  const full = [demo("A", "P1"), demo("B", "P2"), demo("C", "P3"), demo("D", "P4"), demo("A", "P5"), demo("B", "P6"), demo("C", "P7"), demo("D", "P8")];
  assert.deepEqual(newestSet(full, LAB), { ids: { A: "P5", B: "P6", C: "P7", D: "P8" }, next: "", complete: true });
  assert.deepEqual(newestSet(full.slice(0, 6), LAB), { ids: { A: "P5", B: "P6" }, next: "C", complete: false });
  assert.deepEqual(newestSet([], LAB), { ids: {}, next: "A", complete: false });
  assert.deepEqual(newestSet([demo("B", "P1")], LAB).next, "A", "a set that does not start with A is not continued");
  const s = mapDemoStatus({ online: true, lab: LAB.toUpperCase().replace("0X", "0x"), set: { ids: { A: "P5", B: "bad" }, next: "C", complete: false } });
  assert.deepEqual(s.set.ids, { A: "P5" });
});

test("the input rules match the contract's", () => {
  assert.equal(prefixProblem(DEMO_PREFIX), "");
  assert.match(prefixProblem("https://"), /names the lowercase host/);
  assert.match(prefixProblem("https://Journal.example/"), /lowercase/);
  assert.match(prefixProblem("https://journal.example/res"), /ends with \//);
  assert.match(rulesProblem("https://a.example/,https://a.example/"), /once/);
  assert.equal(urlProblem(DEMO_PREFIX + "a-light-sleep.html"), "");
  assert.match(urlProblem("http://a.example/x"), /starts with https/);
  assert.match(urlProblem("https://a.example/x?y=1"), /only letters/);
  assert.ok(underRule(DEMO_PREFIX + "b.html", DEMO_PREFIX));
  assert.ok(!underRule(DEMO_PREFIX, DEMO_PREFIX));
  assert.equal(lineProblem("Week 6", SIZES.time, "the time point"), "");
  assert.match(lineProblem("Wéek 6", SIZES.time, "the time point"), /ASCII/);
});
