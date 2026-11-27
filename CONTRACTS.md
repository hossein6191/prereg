# Contracts

One file: `contracts/prereg.py`, class `Prereg`. It targets GenVM v0.4 (`# v0.4.0`, runner
`py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0`), the runner Studio v0.123 ships.

## Prereg

### Purpose

It catches outcome switching with a bond behind it. A researcher preregisters a study's primary outcome
(outcome, measure, comparison, time point) before collecting data. Later, a published results page is read
under consensus to check whether it reports that outcome as primary. A checker who finds a switch takes the
researcher's bond, and a researcher whose page is faithful gets the verified mark and the checker's stake.

### Consensus

One round, `_judge(prereg, url, argument, expect_fp)`, run in `challenge()`, `self_report()` (through `_read`)
and `appeal()`. None of these takes value. It is one `gl.vm.run_nondet(leader_fn, validator_fn)` block. The
leader closure:

1. `gl.nondet.web.get(url)`. A raise is `[TRANSIENT]`, a 4xx is `[EXTERNAL]`, and any other status outside 2xx
   is `[TRANSIENT]`.
2. `page = _page_text(_visible(_decoded(body)))`. The page is refused whole (`[EXTERNAL]`), never cut, when it
   is over 96,000 bytes or 24,000 characters, has more than 6,000 characters of visible text, or has fewer
   than 40. Tags become spaces, script and style text is dropped, and whitespace is collapsed.
3. `fp = sha256(page)`. On an appeal, a page whose fp is not the first reading's is `[EXTERNAL]`.
4. PRIMARY twice (PREREGISTERED then PAGE, and PAGE then PREREGISTERED), then SWITCH twice. On an appeal the
   ARGUMENT block follows the other two, with a notice before the blocks that it is one party's argument.
5. A model failure is `[LLM_ERROR]`. The value is `{"mask": <primary letter><switch letter>, "fp": <64 hex>}`.

The validator (`_agrees`) always redoes the task inside `try`. It agrees with a returned leader only on an equal
value, and with a failed leader only on the same `[EXPECTED]`/`[EXTERNAL]` text or `[TRANSIENT]` on both sides.
It never agrees with `[LLM_ERROR]`.

| letter | primary (both orders) | switch (both orders) |
|---|---|---|
| R / S | `reported_primary` twice | `switched` twice |
| D / N | `demoted_or_missing` twice | `not_switched` twice |
| U | anything else | anything else |

Outcome: `RN` faithful, `DS` switched, `DN` demoted, anything else unclear. A fingerprint this study has
already read is a repeat, whatever the mask.

### State

`Study` rows `P<n>` hold the researcher, the five text fields, the prefixes, the bond, the stake (bond // 4),
the registration time, `closes_at`, the status (open, pending, verified, switched, demoted, lapsed), the current
or final reading, counts, the final page's sha256 and address, and the forfeit. `Reading` rows `R<n>` hold the
kind, who asked, the address, the fp, the mask and outcome, the held stake, the appeal window, the appeal
(appellant, reason, mask, outcome, result, where its stake went), the final outcome, the forfeit and how it
settled. Numbered lists (`researcher:`, `study:`, `by:`) give O(1) appends and paged views. `read_urls` and
`seen_fps` key the once-only rules per study. `balances` is free credit. `held_total` is every bond and stake
held.

### Methods

Writes: `deposit` (the only payable call; never raises), `withdraw`, `register`, `challenge`, `self_report`,
`appeal`, `settle`, `lapse`. Views: `study`, `mark`, `studies`, `studies_of`, `reading`, `readings_of`,
`readings_by`, `credit`, `stats`, `rules`. Every list view returns at most 20 rows. Every write is O(1): a
settlement touches one reading, one study and at most four balances.

### Invariant

The contract's balance equals `held_total + credit_total` (`stats().balance_owed`). It is checked after every
step of the offline suite and on chain before and after the withdrawals.
