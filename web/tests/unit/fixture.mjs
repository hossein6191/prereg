// Rows in the register's own JSON shape, for the pure helpers.
import { mapReading, mapStudy } from "../../lib/parse.ts";

export const LAB = "0x" + "1".repeat(40);
export const ME = "0x" + "2".repeat(40);
export const OTHER = "0x" + "3".repeat(40);
export const REGISTRY = "0x" + "4".repeat(40);
export const GEN = 10n ** 18n;

export const study = (over = {}) =>
  mapStudy({
    study: "P7", researcher: LAB, title: "Morning bright light and sleep onset in night-shift nurses", primary_outcome: "Sleep onset latency in the first day-sleep after a night shift",
    measure: "Wrist actigraphy, minutes from lights-out to sleep onset", comparison: "30 minutes of 10,000 lux bright light at shift end versus a dim red-light control", time_point: "Week 6",
    results_prefix: "https://raw.githubusercontent.com/hossein6191/prereg/8a6fae09dcaac4d221f4a2471f5d0f5b874dbbc4/studies/", bond: String(GEN), stake: String(GEN / 4n),
    registered_at: 1000, closes_at: 1000 + 21600, status: "open", taking_readings: true, lapsable: false, current: "", readings: 0, unclear: 0, repeats: 0,
    page_sha256: "", page_url: "", forfeit: "0", forfeit_to: "", settled_at: 0, now: 1500, ...over,
  });

export const reading = (over = {}) =>
  mapReading({
    reading: "R3", study: "P7", kind: "challenge", by: ME, url: "https://raw.githubusercontent.com/x/y/z/studies/a-light-sleep.html", fp: "a".repeat(64), mask: "RN", outcome: "faithful",
    stake: String(GEN / 4n), at: 2000, appeal_end: 2900, state: "pending", may_appeal: "anyone but the researcher", appellant: "", reason: "", appeal_mask: "", appeal_outcome: "",
    appeal_result: "", appeal_bond_to: "", final: "", forfeit: "0", forfeit_to: "", settled_by: "", settled_at: 0, ...over,
  });
