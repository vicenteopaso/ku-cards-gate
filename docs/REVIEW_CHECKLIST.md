# Review Checklist

One checklist for every change, human or AI-authored. Automated checks cover a lot; this list is for the judgment CI cannot make.

## How to use

| Change type                                  | Do                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| Docs, formatting, minor fix                  | Section 1 (spirit), 9, and anything the diff touches                    |
| Feature, refactor, fix                       | Sections 1–10 as applicable                                             |
| Security-sensitive (`text.mjs`, `src/infra/`, workflows) | Section 2 twice, plus a second reviewer; try hostile text by hand |
| AI-generated                                 | Everything above, plus section 11                                       |

**Authors:** self-review against this list before requesting review and tick the matching items in the PR template.
**Reviewers:** leave comments that cite the item or a `FP-NN` ID from [Forbidden Patterns](./FORBIDDEN_PATTERNS.md). Blockers are items in sections 2 (security), 3 (accessibility), and 4 (tests); the rest are judgment calls.

---

## 0. Spec and scope

- [ ] The PR links its spec (Tier 1–2) or states why none is needed (Tier 0)
- [ ] The diff matches the spec; extra behavior was added to the spec first
- [ ] An ADR is linked for architecture changes (label `architecture-change`)
- [ ] No unrelated refactors, reformatting, or drive-by changes
- [ ] The answers to the KU Cards are true, as far as you can tell. The gate only checked that they are there.

## 1. Code quality

- [ ] `pnpm lint` and `pnpm typecheck` pass with no new warnings
- [ ] No `any` or lint disables without an in-line justification
- [ ] Functions have one responsibility; names say what they do
- [ ] No duplicated logic; no dead code or commented-out blocks
- [ ] Follows [Engineering Standards](./ENGINEERING_STANDARDS.md) and the layer contract in `sdd.yaml`

## 2. Security

- [ ] All external input is checked in `event.mjs` or `config.mjs` before it is used
- [ ] Text from a pull request reaches the comment and the log only through `src/domain/text.mjs`
- [ ] Names from a diff are shown, never values
- [ ] No new host, permission, process or checkout, or an ADR for it
- [ ] The diff still cannot pass when it was not read in full
- [ ] New regular expressions stay quick on hostile lines
- [ ] No secrets in code, tests or examples
- [ ] New development dependencies are justified, maintained, license-compatible, and pass the audit; no runtime dependencies
- [ ] [Configuration](./CONFIGURATION.md) updated for new inputs, settings and variables

## 3. Accessibility

- [ ] Headings of the comment in order; pictures have a text; links have a name
- [ ] The comment says the same without its pictures
- [ ] Nothing relies on colour or a symbol alone

## 4. Testing

- [ ] New behavior has unit tests; a new way for a run to end has an end-to-end test
- [ ] A changed detector has a test that triggers it **and a lookalike that must not**
- [ ] Bug fixes include a regression test that fails without the fix
- [ ] Tests cite spec requirement IDs
- [ ] Tests assert behavior, not implementation; no fixed sleeps
- [ ] No skipped, deleted, or weakened tests; coverage thresholds not lowered

## 5. Performance

- [ ] No request that could be avoided
- [ ] The comment stays short: twelve pictures at most, answers cut

## 6. False alarms

- [ ] Would an author with little patience agree that the question fits this diff?
- [ ] If the rule asks in more cases, the PR says so and is labelled `minor`
- [ ] [Detection](./DETECTION.md) lists what is detected, missed, and wrongly flagged

## 7. Architecture and maintainability

- [ ] Layer boundaries respected; no cross-layer imports
- [ ] No shared mutable state; side effects isolated in the right layer
- [ ] Centralized modules used (`text.mjs`, `event.mjs`, `github.mjs`, `runner.mjs`)
- [ ] The simplest design that meets the spec; no speculative abstractions
- [ ] Failure modes handled: timeouts, retries with limits, partial failure, idempotency

## 8. Words

- [ ] Card, answer and gate are used as in the [Design System](./DESIGN_SYSTEM.md)
- [ ] Questions come from `cards.json` and are not retyped
- [ ] Messages say what happened and what to do, and do not blame

## 9. CI, build, and delivery

- [ ] All required checks are green (see `sdd.yaml` → `devex.ci.required-checks`)
- [ ] `pnpm check` passes: samples, templates and vendored cards are up to date
- [ ] Inputs, outputs, settings and the answer format are backward compatible, or the PR is labelled `major`
- [ ] Rollout and rollback are described for anything risky
- [ ] CHANGELOG / release label is correct (`feat`, `fix`, `docs`, …)

## 10. Documentation

- [ ] README, reference docs, templates, and `sdd.yaml` reflect the change
- [ ] Comments explain why, not what; no stale comments
- [ ] Spec status updated; follow-ups filed as issues

## 11. AI-specific checks

- [ ] The author understands every line; nothing is accepted on trust
- [ ] No hallucinated APIs, packages, or options (verify they exist in the installed version)
- [ ] No invented tests that assert nothing; no fabricated results in the PR description
- [ ] The agent stayed in scope and did not touch CI config, permissions, or model settings unprompted
- [ ] Claims in the PR are backed by evidence (commands run, screenshots)
- [ ] Security, architecture, auth, payments, and data-integrity changes have explicit human approval

## 12. Merge readiness

- [ ] PR title follows `type: summary`; description explains what **and why**
- [ ] Skipped checklist items are listed in the PR with the reason
- [ ] Required approvals obtained, including code owners for governance files
- [ ] Branch is up to date with `main`; history is clean
- [ ] After merge: set the spec to `implemented`, and decide whether this needs a release

## Quick reference: frequent catches

1. A detector without a test for the lookalike
2. Text from the diff in a message without `code()` or `oneLine()`
3. A rule that got stricter in a patch version
4. [Detection](./DETECTION.md) not updated
5. A new setting that is missing from the schema
6. Test passes only because it asserts nothing
7. Spec or `sdd.yaml` not updated after a design change
