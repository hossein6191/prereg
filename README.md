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

## The site

`web/` is the site: Next.js 16, genlayer-js 2.0.0, deployed with `web` as its root directory. It looks like a
laboratory notebook, and every study is a page of it.

- **Front page**: the problem, the method in one minute, live counts from `stats()`, and the demo lab.
- **The register**: every study, newest first, with its stamp (as preregistered, outcome switched, primary
  demoted, open, in the appeal window, lapsed).
- **A study's page**: the preregistration as entered, the mark once settled (`mark()`: the verdict and the
  page's sha256), what the visitor may do now (challenge, self-report, appeal, settle, lapse, by role and by the
  chain's clock), and every reading with its mask in words, the page's sha256 and who got what.
- **My notebook**: the visitor's credit (deposit and withdraw), studies and readings. **New entry**: the
  researcher's path. **Method**: `rules()`, word for word.

Every wallet write and every demo write carries the fees quoted by `estimateTransactionFees()`. A transaction
counts as done once it is FINALIZED and carries its execution result. Every wait says what is happening, how
long, whether the visitor must act, whether they can leave, and where their money is.

**The demo lab.** The server holds one throwaway Studio key in `DEMO_KEY` and derives the lab's account from
it. On "Open fresh demo studies" the lab preregisters study A to D, word for word as in the smoke run, under the
pinned `studies/` prefix with a 1 GEN bond and a six-hour window. It keeps itself funded from Studio's faucet and
deposits its own credit. It signs only `deposit`, `register` with those fixed fields, and `self_report` of study
D's own page. It never signs anything a visitor typed. `GET /api/demo/status` says whether it is online and which
studies are the current set. On each demo study, the page lists the demonstration pages with the reading the
network should reach, so one visitor wallet can walk the whole story: B is switched and the bond goes to the
visitor, A is faithful and the stake goes to the lab (appealable for 15 minutes), and C goes unclear, then
repeat, then demoted.

Checked on Studio on 2 December 2026 with the built site and a throwaway visitor account: "Open fresh demo
studies" entered P6 to P9 (A to D, the lab's own deposit first), the visitor challenged P7 with the tutoring report
(`DS`, switched, [0xf13a03ea…](https://explorer-studio.genlayer.com/tx/0xf13a03ea7c07075862f6d47afd0436fd42250b93863cb635abf0a4250feb189a))
and P6 with the sleep article (`RN`, faithful, [0x9c1afcc9…](https://explorer-studio.genlayer.com/tx/0x9c1afcc9f3dedaa561cffb63cf3d67111735c383f8877522054443deb57d0da0)),
then settled P7 after its window: the 1 GEN bond went to the visitor
([0x145b4114…](https://explorer-studio.genlayer.com/tx/0x145b41145b68220ff7851e248ab2aa742d5461c2785c016ba787ddfd5854b3f8)).

```bash
cd web
npm ci
npm run test:site    # pure helpers: fee quote, isDone, the copy for every state and role, the demo script
npm run typecheck && npm run lint && npm run build
DEMO_KEY=0x... npm start
```

## What is in this repository

| path | what |
|---|---|
| `contracts/prereg.py` | the contract, GenVM v0.4 |
| `web/` | the site, with the demo lab's server routes |
| `studies/` | the fictional results pages the validators read, pinned to a commit |
| `tests/test_pure.py` | the offline suite: a stub of the v0.4 runtime and a simulator that gives every node its own web and model |
| `tests/MUTATIONS.md` | 120 defences removed one by one, and the test that caught each |
| `tools/mutate.py` | generates that table; refuses to write it if any mutant survives |
| `tests/on_chain/smoke.mjs` | the run on Studio with genlayer-js 2.0.0 and fees |
| `tests/on_chain/smoke-run.log`, `smoke-run.json` | the log and the record of that run |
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

One run of `tests/on_chain/smoke.mjs` on Studio (chain 61999, Studio v0.123, GenVM v0.4) on 27 November 2026,
from 01:13 to 01:54 UTC. It used five throwaway accounts and genlayer-js 2.0.0, and every transaction carried the
fees quoted by `estimateTransactionFees`. The pages were read from this repository at commit
`8a6fae09dcaac4d221f4a2471f5d0f5b874dbbc4`.

**Register:** [`0xb345ed03F945A8dD0A86a4525782DB82163B4A90`](https://explorer-studio.genlayer.com/address/0xb345ed03F945A8dD0A86a4525782DB82163B4A90).
Its code, read back with `gen_getContractCode`, is byte for byte `contracts/prereg.py` (68,189 bytes,
sha256 `ff2a5b4d5af547e3748f8c3499512d4737cf918c43c8d5374e85273c0dd0cc55`).

**49 checks passed, 0 failed.** There were 34 transactions in 34 steps, none sent twice. Every one was
FINALIZED. Every refusal ended FINISHED_WITH_ERROR with its reason, and everything else FINISHED_WITH_RETURN.
After the deploy, the run was moved to a process that outlives the terminal and continued from its saved state
(`RESUME=1`). Nothing was sent again. The log is `tests/on_chain/smoke-run.log`. The record (every step,
receipt, view and balance, no keys) is `tests/on_chain/smoke-run.json`.

| who | call | tx | votes (agree/disagree/idle) | result |
|---|---|---|---|---|
| REGISTRY | deploy `prereg.py` | [0x761c0ba5…](https://explorer-studio.genlayer.com/tx/0x761c0ba56fc0d3c5d1cae8cb61b7783a8774ff4eb289d1a0096d12291d3209d1) | 3/0/2 | deployed; code byte for byte the repository file |
| LAB | `deposit` | [0x1059850a…](https://explorer-studio.genlayer.com/tx/0x1059850a8b72471ccce6a83405f44d396842be21dc22dc67694b0fc7e2da4137) | 3/0/2 | credit 6 |
| CHECK | `deposit` | [0xb0d13d8a…](https://explorer-studio.genlayer.com/tx/0xb0d13d8a818de08990d0670c15036fc5d6251b9e8c0403d6c526815994fb6274) | 4/0/1 | credit 2 |
| READER | `deposit` | [0x02716441…](https://explorer-studio.genlayer.com/tx/0x0271644113b6c8512896aab5af75d768d50b04470642684ffc5245503b380bb2) | 5/0/0 | credit 1 |
| STRANGER | `deposit` | [0x388ffea9…](https://explorer-studio.genlayer.com/tx/0x388ffea910197c7387980053ab04774e8f84f22dcffb6143278fac221751a2a1) | 4/0/1 | refused with `ok: false`, no raise |
| LAB | `register` | [0xa8e26acc…](https://explorer-studio.genlayer.com/tx/0xa8e26acc2d0c74814ccb6f364351ed7c37464c58beb6dbf1843a4b51045c008a) | 4/0/1 | P1, bond 1, stake 0.25 |
| LAB | `register` | [0xce2428ce…](https://explorer-studio.genlayer.com/tx/0xce2428ce5f53579664f77c4d0de2e050860eabe6afde9e215c7e9bf39d09e127) | 3/0/2 | P2 |
| LAB | `register` | [0xa2bbe98a…](https://explorer-studio.genlayer.com/tx/0xa2bbe98ad40e3e7399f0169f28126a7c8481cecdead55d570b62082aa9f3cc83) | 4/0/1 | P3 |
| LAB | `register` | [0x10c7c509…](https://explorer-studio.genlayer.com/tx/0x10c7c5097f2c87c0fb9d2bcd5b61473aae2a275d2efd931ed971ef2913c31454) | 4/0/1 | P4 |
| LAB | `register` | [0xa94a6be7…](https://explorer-studio.genlayer.com/tx/0xa94a6be74859962c5aad6964558fca32a0e3a80a2fe192cdf9b56297befe5c80) | 4/0/1 | P5, 30-minute window |
| STRANGER | `register` | [0xaaf852c0…](https://explorer-studio.genlayer.com/tx/0xaaf852c056e38f4934eea38dc4cd296c094e937a69ba6643d85da1135217f73e) | 3/0/2 | refused: deposit() first |
| LAB | `register` | [0xe2c916c5…](https://explorer-studio.genlayer.com/tx/0xe2c916c5532b37941fe7ef966deb07fbe6d55412f7254820943f1f8f041b9fe8) | 3/0/2 | refused: `https://` alone |
| STRANGER | `lapse` P5 | [0xc494e393…](https://explorer-studio.genlayer.com/tx/0xc494e39360ba6fc8a00c86ea220da5ae0eebfb7d34682feeec2e40ede98bd9c7) | 4/0/1 | refused: the window runs |
| LAB | `self_report` P4, d-vocab-texts.html | [0x7083bf7c…](https://explorer-studio.genlayer.com/tx/0x7083bf7c117ddf41fd2a23f9aac300cc1620c9346f874d88e9ad0cfe6e090cad) | 3/0/2 | **faithful** `RN`, pending, no stake |
| STRANGER | `self_report` P1, a-light-sleep.html | [0xe7e021c4…](https://explorer-studio.genlayer.com/tx/0xe7e021c42dff06216317a03af60c9edd76667d3654eaa6faaf5977b065ec47e5) | 4/0/1 | refused: only the researcher self-reports |
| LAB | `challenge` P1, a-light-sleep.html | [0xf1e4e6c7…](https://explorer-studio.genlayer.com/tx/0xf1e4e6c7cba4cee4cf4a6a850954cb55ebad56392c00e35d0231f28fa120608f) | 3/0/2 | refused: the researcher may not challenge |
| CHECK | `challenge` P1,  | [0x57dc1399…](https://explorer-studio.genlayer.com/tx/0x57dc1399f5e8dd1e7069efc47e9d8e6a02bd3bb0862e1ff126829e5c338e127a) | 4/0/1 | refused: outside the results prefix |
| CHECK | `challenge` P1, a-light-sleep.html | [0x0d4c78bb…](https://explorer-studio.genlayer.com/tx/0x0d4c78bb867c1c60bd15c1236c389bdaa0fa319544dedb518e29e2ec288e1821) | 3/0/2 | **faithful** `RN`, pending, 0.25 held |
| LAB | `appeal` R2, … | [0xeccc5078…](https://explorer-studio.genlayer.com/tx/0xeccc50783101b26d1fd4d02126cd727ba3b6a877af161298dec384d31072eeee) | 3/0/2 | refused: a faithful reading is appealed by someone else |
| READER | `appeal` R2, … | [0xe1d4c16a…](https://explorer-studio.genlayer.com/tx/0xe1d4c16aa5b9293889c568e828ba5226656f16961f33ca411943f7604280f071) | 3/0/2 | appeal **upheld** `RN`: 0.25 to LAB, P1 **verified** |
| CHECK | `challenge` P2, b-tutoring-maths.html | [0x15fe9ce0…](https://explorer-studio.genlayer.com/tx/0x15fe9ce0fc142bc155036bc6cff8b425a99d9ceddc384d4b34806501fd1b6547) | 3/0/2 | **switched** `DS` |
| CHECK | `settle` R3 | [0x8cf07fb5…](https://explorer-studio.genlayer.com/tx/0x8cf07fb5a726493dd40d949b7ec1827b94da7101a2da282aaa5a4325446d542e) | 3/0/2 | refused: only the researcher may settle early |
| LAB | `appeal` R3, … | [0x6400320b…](https://explorer-studio.genlayer.com/tx/0x6400320b708d355f957b5bb310ebcdb447a40e358dfbf3e762484a45016147b8) | 3/1/1 | appeal **upheld** `DS`: 0.25 to CHECK, P2 **flagged**, 1 GEN bond to CHECK |
| CHECK | `challenge` P3, c-walking-pending.html | [0x6d184a31…](https://explorer-studio.genlayer.com/tx/0x6d184a31a097833b8e9251a5852a1cc5b54934aa3db88c3343a2a72d4b2411b1) | 3/2/0 | **unclear** `UU`, stake back, P3 open |
| READER | `challenge` P3, mirror/c-walking-pending.html | [0x557e81a4…](https://explorer-studio.genlayer.com/tx/0x557e81a4a18d728320b0522f868e96404a1c4dea5320ebc2c7def58a56abd675) | 3/1/1 | **repeat** of R4, stake back |
| CHECK | `challenge` P3, c-walking-pending.html | [0x0b1429b0…](https://explorer-studio.genlayer.com/tx/0x0b1429b0d862ac75910a78455e69613a2763ed9d7bc61d745eb95e056fb78800) | 4/0/1 | refused: read once per study |
| CHECK | `challenge` P3, c-walking-results.html | [0x692d975a…](https://explorer-studio.genlayer.com/tx/0x692d975ab47847cf57ce9aeedc299eb9125c56db4c0a0d781be5c1ca112f1334) | 3/0/2 | **demoted** `DN` |
| LAB | `settle` R6 | [0xe0a5ed55…](https://explorer-studio.genlayer.com/tx/0xe0a5ed55e6db5505edc4a183f772eefc2588bcf6261ba9620e92bf06f9c6305e) | 3/0/2 | waived: P3 **flagged**, 0.5 to CHECK, 0.5 back |
| STRANGER | `settle` R1 | [0x01291b0f…](https://explorer-studio.genlayer.com/tx/0x01291b0ffea0ec8358be9c24ea7cdd609596384085eb64b8ab4d6102ece63708) | 4/0/1 | after the window: P4 **verified** |
| STRANGER | `lapse` P5 | [0x10cd55e7…](https://explorer-studio.genlayer.com/tx/0x10cd55e773f84693b80f65296c4a338b3a2afcaca48fe6dfdaab681afa7023d8) | 3/0/2 | P5 **lapsed**, 1 GEN back to LAB |
| LAB | `withdraw` | [0x312e68f9…](https://explorer-studio.genlayer.com/tx/0x312e68f96d5e6449ba5f5bb863cf1199ccf99b23dc6c2ea265b696dcb82622c2) | 4/0/1 | 4.75 GEN |
| CHECK | `withdraw` | [0xa9e5891e…](https://explorer-studio.genlayer.com/tx/0xa9e5891e3e5e1cc3cd46c89b522c35afca3f274c62bca29dd6a81eb5d98543d7) | 3/0/2 | 3.5 GEN |
| READER | `withdraw` | [0x98909267…](https://explorer-studio.genlayer.com/tx/0x98909267b58a3d3f5f9beb6d5a99570ae8ad44f62ea30ffc9a829ef7afa8b83b) | 3/0/2 | 0.75 GEN |
| STRANGER | `withdraw` | [0xe4d79166…](https://explorer-studio.genlayer.com/tx/0xe4d79166b1ff14fa86b4ac595d354880b04caf808d9d43859e5f69321e4299ab) | 4/0/1 | refused: no credit |

Read back afterwards:
- P1 and P4 are verified. P2 is switched and P3 demoted, both flagged. P5 lapsed.
- `mark(P1)` gives sha256 `035885809a11…d16e` of the paper's text, and `mark(P2)` gives `9759dce40e7e…d32e`.
- `readings_of(P3)` lists unclear, repeat, demoted.

Before the withdrawals the contract held exactly what it owed (9 GEN, nothing held). Afterwards it held nothing.

**The money table**, fees aside. Each account's balance moved by exactly this, less the fees its own transactions
were charged:

| account | moved |
|---|---|
| LAB | -1.25 GEN (P2's bond 1, half of P3's bond 0.5 and its lost appeal 0.25, less CHECK's and READER's stakes on P1, 0.5) |
| CHECK | +1.5 GEN (P2's bond 1 and half of P3's 0.5; its P1 stake 0.25 lost, LAB's appeal stake 0.25 won) |
| READER | -0.25 GEN (its upheld-against appeal on P1) |
| REGISTRY, STRANGER | 0 |
