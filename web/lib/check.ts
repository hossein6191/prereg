// The register's input rules, mirrored so a form can say what is wrong before anything is signed. The contract
// checks everything again; these only save a visitor a refused transaction. Pure: tests/unit checks each one
// against the contract's own cases.

export const SIZES = {
  title: [10, 120],
  outcome: [10, 200],
  measure: [5, 200],
  comparison: [5, 200],
  time: [2, 80],
  reason: [10, 300],
} as const;
export const MAX_PREFIX = 120;
export const MAX_PREFIXES = 4;
export const MAX_URL = 200;
export const MIN_BOND = 10n ** 18n / 25n;
export const MAX_BOND = 100n * 10n ** 18n;
export const MIN_WINDOW = 1800;
export const MAX_WINDOW = 5 * 365 * 86400;

export function lineProblem(raw: string, [low, high]: readonly [number, number], what: string): string {
  if (raw.length > high) return `${what} is ${low} to ${high} characters; this one is ${raw.length}`;
  const t = raw.trim();
  if (t.length < low) return `${what} is ${low} to ${high} characters; this one is ${t.length}`;
  for (const ch of t) {
    const c = ch.codePointAt(0)!;
    if (c < 32 || c > 126) return `${what} is printable ASCII on one line`;
  }
  return "";
}

const plainAfterScheme = (rest: string) => /^[A-Za-z0-9\-._~/]*$/.test(rest);

export function urlProblem(raw: string): string {
  if (raw.length > MAX_URL) return `the page address is at most ${MAX_URL} characters`;
  const url = raw.trim();
  if (!url.startsWith("https://")) return "the page address starts with https://";
  const rest = url.slice(8);
  if (!plainAfterScheme(rest)) return "the page address uses only letters, digits and - . _ ~ / after https://";
  const i = rest.indexOf("/");
  const host = i < 0 ? rest : rest.slice(0, i);
  const path = i < 0 ? "" : rest.slice(i + 1);
  if (i < 0 || !path || !host.includes(".") || host !== host.toLowerCase() || host.startsWith(".") || host.endsWith(".")) return "the page address names a lowercase host such as journal.example, then a path";
  if (rest.includes("//") || `/${path}/`.includes("/./") || `/${path}/`.includes("/../")) return 'the page address has no empty, "." or ".." segment';
  return "";
}

export function prefixProblem(prefix: string): string {
  if (prefix.length > MAX_PREFIX) return `a results prefix is at most ${MAX_PREFIX} characters`;
  if (!prefix.startsWith("https://")) return "a results prefix starts with https://";
  const rest = prefix.slice(8);
  if (!plainAfterScheme(rest)) return "a results prefix uses only letters, digits and - . _ ~ / after https://";
  const i = rest.indexOf("/");
  const host = i < 0 ? rest : rest.slice(0, i);
  const path = i < 0 ? "" : rest.slice(i + 1);
  if (i < 0 || !host.includes(".") || host !== host.toLowerCase() || host.startsWith(".") || host.endsWith(".")) return "a results prefix names the lowercase host the results will be published on, such as journal.example, and ends with /";
  if (!prefix.endsWith("/")) return "a results prefix ends with /, so it names a host or a folder and never half a name";
  if (rest.includes("//") || `/${path}`.includes("/./") || `/${path}`.includes("/../")) return 'a results prefix has no empty, "." or ".." segment';
  return "";
}

export function rulesProblem(raw: string): string {
  const parts = raw.trim().split(",");
  if (parts.length > MAX_PREFIXES) return `at most ${MAX_PREFIXES} results prefixes, separated by commas`;
  if (new Set(parts).size !== parts.length) return "each results prefix is listed once";
  for (const p of parts) {
    const problem = prefixProblem(p);
    if (problem) return problem;
  }
  return "";
}

/** Whether a page address is under one of a study's prefixes, as the contract decides it. */
export function underRule(url: string, rule: string): boolean {
  return rule
    .split(",")
    .slice(0, MAX_PREFIXES)
    .some((p) => url.startsWith(p) && url.length > p.length);
}
