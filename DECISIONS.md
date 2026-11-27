# Decisions

## 1. What the network agrees on

**A two-letter mask and the page's sha256, nothing else.** The letters are the contract's own. Neither a
reason in the model's words nor a quoted sentence is stored, so honest nodes cannot agree on the verdict while
disagreeing on the stored value. Validators compare the whole value by exact equality. There is no tolerance
anywhere.

**The fingerprint is the whole sha256.** A journal or funder binds to the exact text the verdict was given on.
The full 64 hex characters cost nothing and leave no room for a collision argument.

**What a program can check, the program checks.** Every field's length and alphabet, the bond, the window, the
prefixes, the address and its prefix, who is calling, the study's state and window, the address read before,
the credit, the appeal side and window, and the reason: all are decided in code before any fetch. The outcome
is code over the mask, and the repeat rule is code over the fingerprint.

## 2. Two one-condition questions, both orders

PRIMARY asks only whether the registered outcome is the page's primary outcome. SWITCH asks only whether some
other outcome is presented as primary. Each has three words, defined after it. Switching is DS: the registered
outcome demoted and another put in its place. Demotion with nothing in its place is DN, a lesser breach.
RS (both "reported as primary" and "another as primary") is contradictory and reads unclear rather than being
guessed into either side. Each question is asked with the preregistration first and with the page first. A
reader swayed by position answers differently and lands on U.

**"Not a report of this study" is unclear, in both questions.** Without this, a checker could point at a
"results pending" record, or at another study's paper in the same journal, and have it read as "missing".
Both meanings say that a page which does not report results of the study described (the same intervention and
comparison) is unclear. The demo's P3 pending page exercises exactly this.

**Another measure or another time point is another outcome.** Switching from week 6 to week 12, or from a
clinic reading to a home reading, is the common quiet form of the problem, so both meanings say so explicitly.

## 3. The page is judged whole or not at all

A cap on judged material is a finite probe. A switched primary outcome stated after character 6,000 would
otherwise be invisible to the jury. So a page over the cap, at any of three stages (bytes, raw characters,
visible text), is refused as `[EXTERNAL]` and nothing is stored. The researcher names the results or abstract
page, which is where the primary outcome is stated.

## 4. Who may do what

- **The researcher cannot challenge; only the researcher can self-report.** The two paths are the same reading
  with different stakes: a checker risks a quarter bond, and a self-reporting researcher risks the bond.
- **The side a reading went against appeals, once.** The researcher appeals a breach. Anyone but the
  researcher appeals a faithful reading, because addresses are free: a researcher's second account could
  challenge with its own faithful page, and the open appeal is what keeps that mark honest.
- **A faithful reading always waits out its appeal window**, even though nobody has a "side" to waive it for.
  The researcher may settle a reading against itself early, which waives its appeal.
- **`lapse` is open on purpose.** It can only return the bond to the researcher's own credit, and only after
  the window the researcher chose has ended with the study open.
- **One reading at a time; a settled verdict is final.** A verdict that can be re-run can be destroyed. A study
  that read unclear stays open, but every address and every page text it has read is spent, so the same
  material cannot be re-rolled.

## 5. An appeal is a second reading, not a vote

The appeal runs the same four askings about the same text: the page must hash as it did, or nothing happens.
The appellant's reason is fenced in its own ARGUMENT block, with a notice that it is one party's argument and is
weighed only as far as the page bears it out. The second reading replaces the first only if it is better for
the appellant, ranked for the researcher as faithful > unclear > demoted > switched. Otherwise the first stands.
Both readings stay on the row. An appeal that turns a breach into unclear reopens the study, and its page stays
spent.

## 6. The money

- **Credit, not value, moves in judged calls.** Only `deposit` is payable, and it never raises or runs the
  model. Bonds and stakes come from credit, are held in `held_total`, and return to credit. Only `withdraw`
  sends value.
- **The stake is a quarter of the bond**, so the researcher cannot price checkers out, and one constant sets
  both the challenge and the appeal stake.
- **Demoted forfeits half.** Omitting the registered outcome without promoting another is a breach, but a
  smaller one than replacing it.
- **A self-reported breach forfeits to the registry**, the deploying account. There is no checker to pay, and
  forfeiting to nobody would strand value. A self-report must still cost something to fail, or it would be a
  free option on the verified mark.
- **An outsider who overturns a faithful reading takes the forfeit**, and the original checker gets its stake
  back. The person who won the argument is the one paid.

## 7. Bounds

Every loop is bounded by a constant or by a page the contract refuses beyond a constant, and a static test lists
them. Settlement touches one reading and one study. List views return at most 20 rows.

## 8. Measured on the v0.4 tooling

- `gl.message.raw["datetime"]` is the clock. A transaction with no readable clock is refused, never defaulted.
- Studio v0.123: generic `estimateTransactionFees()` quotes the deposit, and every write carries it. Each
  receipt is checked for `FINALIZED` and `txExecutionResultName`.
- `genvm-lint` 0.11.1rc2 reports E014 on `@gl.storage.allow` dataclasses. This is a false positive on the v0.4
  runner, and validation passes.
