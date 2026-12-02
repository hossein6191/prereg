// The Method page quotes rules() word for word: the kept copy's questions and meanings are the contract's own
// strings, and the site's source carries no local path or key.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { RULES_COPY } from "../../lib/contract-rules.ts";

const src = readFileSync(new URL("../../../contracts/prereg.py", import.meta.url), "utf8").replace(/"\s*\n\s*"/g, "");

test("the kept rules() copy carries the contract's questions and meanings", () => {
  for (const t of [...Object.values(RULES_COPY.questions), ...Object.values(RULES_COPY.meanings)]) assert.ok(src.includes(t.slice(0, 60)), t.slice(0, 60));
  assert.deepEqual(RULES_COPY.outcomes.faithful, "RN");
  assert.equal(RULES_COPY.askings.length, 4);
});

test("no machine path, and no key in the site's source", () => {
  const root = new URL("../../", import.meta.url).pathname;
  const walk = (d) => readdirSync(d).flatMap((n) => (n === "node_modules" || n === ".next" || n.startsWith("._") ? [] : statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  for (const f of walk(root).filter((f) => /\.(ts|tsx|mjs|css|json|md)$/.test(f) && !f.endsWith("package-lock.json") && !f.endsWith("rules.test.mjs"))) {
    const t = readFileSync(f, "utf8");
    assert.doesNotMatch(t, /\/Volumes\/|\/Users\/|primitives-deploy/, f);
    assert.doesNotMatch(t, /0x[0-9a-f]{64}"/i, f + " holds what looks like a key");
  }
});
