# Prereg

**A study's primary outcome, preregistered on chain with a bond, and checked against the published results by
validators who read the page themselves.**

## The problem

Outcome switching is one of the best documented failures in research. A trial registers one primary outcome,
the data come in, and the paper leads with another: a secondary measure that happened to reach significance, the
same measure at a different time point, or a new outcome nobody registered. The registered outcome is demoted
to a supplementary table or quietly left out. Audits of published trials have found it again and again, and
registries such as ClinicalTrials.gov and OSF exist partly to catch it. But a registration is only a record.
Comparing it with the paper is manual, slow and unpaid, and nothing happens to the researchers when it is
skipped.

## What it is

Prereg is a register of primary outcomes with money behind them.

- A **researcher** registers a study before collecting data: a title and four closed fields (the primary
  outcome, how it is measured, the comparison, the time point). They also give the address prefixes the results
  will be published under, a window, and a **bond** held from their credit. The registration's time on chain is
  the proof that it came first.
- Once results are out, a **checker** (anyone but the researcher) may **challenge**. The checker names one
  results page under the study's prefixes and stakes a quarter of the bond.
- Or the researcher may **self-report** the page, with the bond at stake, to earn the verified mark early.
- The network reads the page in one consensus round and the money follows the verdict:
  - **faithful**: the study is *verified as preregistered*, bound to the sha256 of the page's text. The bond
    comes back, and a checker's stake goes to the researcher.
  - **switched**: the study is *flagged*. The researcher's whole bond goes to the checker.
  - **demoted**: the study is *flagged*. Half the bond goes to the checker and half comes back.
  - **unclear**: every stake comes back and the study stays open for another page.
- A faithful, switched or demoted reading waits 15 minutes for **one bonded appeal** by the side it went
  against. The researcher may appeal a breach. Anyone but the researcher may appeal a faithful reading.

A journal, a funder or a registry reads `mark(study)`: verified or flagged, and the sha256 of the page text the
verdict was given on.

## How consensus is used

Every challenge, self-report and appeal is one `gl.vm.run_nondet` block. Every validator fetches the page
itself, keeps the text a visitor reads (tags removed, script and style dropped, whitespace collapsed) and hashes
it with sha256. Then it asks two one-condition questions, each once in each presentation order
(PREREGISTERED first, then PAGE first):

| | question | closed answers |
|---|---|---|
| PRIMARY | Does the PAGE report the PREREGISTERED primary outcome as the study's primary outcome? | `reported_primary`, `demoted_or_missing`, `unclear` |
| SWITCH | Does the PAGE present an outcome other than the PREREGISTERED primary outcome as the study's primary outcome? | `switched`, `not_switched`, `unclear` |

Each answer's meaning is spelled out in the prompt. The same outcome with another measure or at another time
point counts as another outcome. A page that does not report results of this study at all (a "results pending"
record, another study's paper) is `unclear`, never a breach. The two orders become one letter per question:
`R`/`D` for primary, `S`/`N` for switch, and `U` for any disagreement or unreadable answer. The contract stores the
two-letter mask and the page's sha256, and validators compare **the whole value by exact equality**:

| mask | outcome |
|---|---|
| `RN` | faithful |
| `DS` | switched |
| `DN` | demoted |
| anything else | unclear |
| (a page text this study already read, under any address) | repeat: nothing judged, stakes back |

A validator always redoes the work itself, and its own failure counts as a disagreement. It agrees with a
failed leader only if it fails the same way, and never with a model failure. The model reads the preregistration,
the page text and, on an appeal, the appellant's reason. It never sees an amount, an address, a study id or a
clock. All of these are fenced (`<` and `>` replaced, never deleted) and placed between delimiter lines tagged
with the sha256 of their own text. The prompt says before the blocks that they are untrusted.

## Who may do what

| call | who | when |
|---|---|---|
| `deposit()` (payable) | anyone, to its own credit | any time; never raises, never runs the model |
| `withdraw()` | anyone, all of its own free credit | any time |
| `register(title, primary_outcome, measure, comparison, time_point, results_prefix, bond, window_seconds)` | anyone; the sender becomes the researcher | bond from credit |
| `challenge(study, url)` | anyone but the researcher | study open, window running, stake from credit |
| `self_report(study, url)` | the researcher only | study open, window running |
| `appeal(reading, reason)` | the researcher for switched/demoted; anyone else for faithful | within the 15-minute appeal window, once |
| `settle(reading)` | anyone after the appeal window; the researcher earlier, only on a reading against itself | a faithful reading always waits out its window |
| `lapse(study)` | anyone (open on purpose: it can only return the bond to its researcher) | the window has ended, study open |

Every write is bound to its sender except `lapse`, and a static test names that exception. A study takes one
reading at a time and one per page address. A settled verdict is final. Every refusal comes before the fetch,
and nothing is written before the round.

## The money

All value moves as credit: `deposit` adds it, `withdraw` pays it out, and nothing else sends value. With a bond
B and a stake B/4:

| final | researcher | checker | appellant |
|---|---|---|---|
| faithful | B back, + the checker's B/4 | loses B/4 | an upheld appeal's B/4 to the researcher |
| switched | loses B | B, its B/4 back | the researcher's upheld appeal B/4 to the checker |
| demoted | B/2 back, loses B/2 | B/2, its B/4 back | as above |
| unclear / repeat | nothing moves | B/4 back at once | |
| lapse | B back | | |

An overturned appeal keeps its stake, and the second reading replaces the first. If an outsider overturns a
faithful reading into a breach, the forfeit goes to that appellant. On a self-report a breach forfeits to the
**registry** (the deploying account). An appeal the researcher loses on a self-report pays the registry its
stake as well. The contract always holds exactly every held bond and stake plus all free credit (`stats().balance_owed`).

## The demonstration

Five fictional studies, with results pages in `studies/` pinned to one commit and read from
raw.githubusercontent.com:

| study | page | outcome |
|---|---|---|
| P1 bright light and sleep onset in night-shift nurses | `a-light-sleep.html`: sleep onset latency by actigraphy at week 6, named primary | faithful, then an outsider's appeal upheld |
| P2 peer tutoring and Year 8 maths | `b-tutoring-maths.html`: maths confidence named primary, the test score demoted to secondary | switched, the researcher's appeal upheld |
| P3 walking groups and blood pressure | `c-walking-pending.html`: "no results posted yet" | unclear |
| | `mirror/c-walking-pending.html`: the same text under another address | repeat |
| | `c-walking-results.html`: systolic pressure only among secondary outcomes, no primary named | demoted, waived |
| P4 text-message prompts and Spanish vocabulary | `d-vocab-texts.html`, self-reported | faithful, settled after its window |
| P5 standing desks and attention | none | lapsed |

Every study, venue and number in them is invented.

## Real use

- A **journal** requires a Prereg study id at submission and reads `mark()` before publication. A flagged
  study is sent back to explain the switch.
- A **funder** asks grantees to preregister with a bond, and pays checkers out of the bonds of grantees who
  switched.
- A **registry** (OSF- or ClinicalTrials-style) lists the mark beside the record, bound to the page hash.

## The limits, stated plainly

- **The researcher names the results prefixes.** A consumer must check that they are the venue it knows. A
  researcher who owns the host owns the page. `https://` alone is refused, but any host is accepted.
- **The mark is bound to one page's text.** A later version of the paper is another page. A researcher could
  self-report a faithful preprint and then publish a switched journal version, so a consumer compares
  `page_sha256` with what it is reading.
- **Text only, at most 6,000 characters of it.** A full paper is refused whole, never cut. Name the results or
  abstract page.
- **Pages must hold still.** A page that reads differently between fetches gets no agreement and stores
  nothing.
- **Addresses are free.** A researcher's second account could challenge with a faithful page and verify for
  nothing. That is why anyone else may appeal every faithful reading within its window.
- **An unclear reading costs the checker nothing** but fees. Each address and each page text is read once per
  study, so it cannot be retried until it suits.
- **Not truth.** The network judges whether the page reports the registered outcome as primary. It does not
  judge whether the findings are true or the statistics sound.

## What is in this repository

| path | what |
|---|---|
| `contracts/prereg.py` | the contract, GenVM v0.4 |
| `studies/` | the fictional results pages the validators read, pinned to a commit |
| `tests/test_pure.py` | the offline suite: a stub of the v0.4 runtime and a simulator that gives every node its own web and model |
| `tests/MUTATIONS.md` | 120 defences removed one by one, and the test that caught each |
| `tools/mutate.py` | generates that table; refuses to write it if any mutant survives |
| `tests/on_chain/smoke.mjs` | the run on Studio with genlayer-js 2.0.0 and fees |
| `tests/on_chain/smoke-run.log` | the log of that run |
| `CONTRACTS.md`, `DECISIONS.md` | the one-page summary and the reasons |

## Running it

```bash
pip install -r requirements-dev.txt
pytest tests/ -q                          # 171 passed, under a second, no network
python tools/mutate.py                    # 120 / 120 killed, rewrites tests/MUTATIONS.md
genvm-lint check contracts/prereg.py      # validation passes; lint reports only E014, see below

npm ci
node tests/on_chain/smoke.mjs <owner>/<repo> <commit>   # the studies/ pages must be pushed at that commit
```

`genvm-lint` 0.11.1rc2 reports E014 ("needs @allow_storage decorator") on the two `@gl.storage.allow`
dataclasses. `@allow_storage` does not exist on the v0.4 runner, so this is a known false positive. Validation
passes.

## Network

GenLayer Studio, `studio.genlayer.com`, chain 61999, Studio v0.123 (GenVM v0.4). Every deploy and write
carries the fee distribution and deposit quoted by `estimateTransactionFees`.

## Evidence

Pending: the on-chain run is recorded here once it has finished.
