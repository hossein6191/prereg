// The register's views answer JSON strings. These turn them into typed rows, forgivingly: a missing field
// becomes its empty value, never an exception, and an address is always lowercase.

export type StudyStatus = "open" | "pending" | "verified" | "switched" | "demoted" | "lapsed";
export type Outcome = "faithful" | "switched" | "demoted" | "unclear" | "repeat";

export type Study = {
  id: string;
  researcher: string;
  title: string;
  outcome: string;
  measure: string;
  comparison: string;
  timePoint: string;
  prefix: string;
  bond: string;
  stake: string;
  registeredAt: number;
  closesAt: number;
  status: StudyStatus;
  takingReadings: boolean;
  lapsable: boolean;
  current: string;
  readings: number;
  unclear: number;
  repeats: number;
  pageSha: string;
  pageUrl: string;
  forfeit: string;
  forfeitTo: string;
  settledAt: number;
  /** the chain's clock when the view was answered, in seconds; 0 when it gave none */
  now: number;
};

export type Reading = {
  id: string;
  study: string;
  kind: "challenge" | "self_report";
  by: string;
  url: string;
  fp: string;
  mask: string;
  outcome: Outcome;
  stake: string;
  at: number;
  appealEnd: number;
  state: "pending" | "settled";
  mayAppeal: string;
  appellant: string;
  reason: string;
  appealMask: string;
  appealOutcome: Outcome | "";
  appealResult: "upheld" | "overturned" | "";
  appealBondTo: string;
  final: Outcome | "";
  forfeit: string;
  forfeitTo: string;
  settledBy: "immediate" | "window" | "waived" | "appeal" | "";
  settledAt: number;
};

export type Paged<T> = { total: number; offset: number; rows: T[]; now: number };

export type Stats = {
  studies: number;
  notFinal: number;
  verified: number;
  switched: number;
  demoted: number;
  lapsed: number;
  readings: number;
  unclear: number;
  repeats: number;
  appeals: number;
  overturned: number;
  held: string;
  credit: string;
  balanceOwed: string;
  registry: string;
};

type Row = Record<string, unknown>;

export function asRow(raw: unknown): Row {
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Row) : {};
}

export const str = (v: unknown, fallback = ""): string => (v === undefined || v === null ? fallback : String(v));
export const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const atto = (v: unknown) => (/^\d+$/.test(str(v)) ? str(v) : "0");
const low = (v: unknown) => str(v).toLowerCase();

const STATUSES: StudyStatus[] = ["open", "pending", "verified", "switched", "demoted", "lapsed"];
const OUTCOMES: Outcome[] = ["faithful", "switched", "demoted", "unclear", "repeat"];
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(str(v) as T) ? (str(v) as T) : fallback);

export function mapStudy(raw: unknown): Study | null {
  const r = asRow(raw);
  if (!r.study || r.error) return null;
  return {
    id: str(r.study),
    researcher: low(r.researcher),
    title: str(r.title),
    outcome: str(r.primary_outcome),
    measure: str(r.measure),
    comparison: str(r.comparison),
    timePoint: str(r.time_point),
    prefix: str(r.results_prefix),
    bond: atto(r.bond),
    stake: atto(r.stake),
    registeredAt: num(r.registered_at),
    closesAt: num(r.closes_at),
    status: oneOf(r.status, STATUSES, "open"),
    takingReadings: r.taking_readings === true,
    lapsable: r.lapsable === true,
    current: str(r.current),
    readings: num(r.readings),
    unclear: num(r.unclear),
    repeats: num(r.repeats),
    pageSha: str(r.page_sha256),
    pageUrl: str(r.page_url),
    forfeit: atto(r.forfeit),
    forfeitTo: low(r.forfeit_to),
    settledAt: num(r.settled_at),
    now: num(r.now) > 0 ? num(r.now) : 0,
  };
}

export function mapReading(raw: unknown): Reading | null {
  const r = asRow(raw);
  if (!r.reading || r.error) return null;
  const appealOutcome = str(r.appeal_outcome);
  const final = str(r.final);
  return {
    id: str(r.reading),
    study: str(r.study),
    kind: str(r.kind) === "self_report" ? "self_report" : "challenge",
    by: low(r.by),
    url: str(r.url),
    fp: str(r.fp),
    mask: str(r.mask),
    outcome: oneOf(r.outcome, OUTCOMES, "unclear"),
    stake: atto(r.stake),
    at: num(r.at),
    appealEnd: num(r.appeal_end),
    state: str(r.state) === "pending" ? "pending" : "settled",
    mayAppeal: str(r.may_appeal),
    appellant: low(r.appellant),
    reason: str(r.reason),
    appealMask: str(r.appeal_mask),
    appealOutcome: OUTCOMES.includes(appealOutcome as Outcome) ? (appealOutcome as Outcome) : "",
    appealResult: str(r.appeal_result) === "upheld" ? "upheld" : str(r.appeal_result) === "overturned" ? "overturned" : "",
    appealBondTo: low(r.appeal_bond_to),
    final: OUTCOMES.includes(final as Outcome) ? (final as Outcome) : "",
    forfeit: atto(r.forfeit),
    forfeitTo: low(r.forfeit_to),
    settledBy: (["immediate", "window", "waived", "appeal"] as const).find((x) => x === str(r.settled_by)) ?? "",
    settledAt: num(r.settled_at),
  };
}

export function mapPage<T>(raw: unknown, map: (row: unknown) => T | null): Paged<T> {
  const r = asRow(raw);
  const rows = Array.isArray(r.rows) ? (r.rows.map(map).filter(Boolean) as T[]) : [];
  return { total: num(r.total), offset: num(r.offset), rows, now: num(r.now) };
}

export function mapStats(raw: unknown): Stats {
  const r = asRow(raw);
  return {
    studies: num(r.studies),
    notFinal: num(r.not_final),
    verified: num(r.verified),
    switched: num(r.switched),
    demoted: num(r.demoted),
    lapsed: num(r.lapsed),
    readings: num(r.readings),
    unclear: num(r.unclear),
    repeats: num(r.repeats),
    appeals: num(r.appeals),
    overturned: num(r.overturned),
    held: atto(r.held),
    credit: atto(r.credit),
    balanceOwed: atto(r.balance_owed),
    registry: low(r.registry),
  };
}

export const mapCredit = (raw: unknown): string => atto(asRow(raw).credit);
