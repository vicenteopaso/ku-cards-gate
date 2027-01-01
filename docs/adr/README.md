# Architecture Decision Records

ADRs capture significant decisions with their context, alternatives, and consequences, so future contributors (and agents) understand **why** the system is the way it is and do not undo good decisions by accident.

## When to write one

Write an ADR when a decision:

- changes system structure, layer boundaries, or introduces a layer (CONSTITUTION-07)
- adopts or removes a framework, library class, or platform
- affects security, privacy, or performance trade-offs
- breaks or changes a public contract
- amends the Constitution (`constitution-amendment`) or `sdd.yaml` structure
- is the kind of thing you would otherwise explain at length in a PR description

Rule of thumb: if a reviewer might ask "why not X?", write it down. If the decision is a one-line implementation detail, don't.

PRs labeled `architecture-change` MUST link an ADR; `pr-template-check` enforces it.

## How

1. Copy [`0000-adr-template.md`](./0000-adr-template.md) to `NNNN-short-kebab-title.md` using the next free four-digit number. Numbers are never reused.
2. Fill in context, drivers, options (at least two real ones), the decision, and honest consequences.
3. Set `Status: Proposed` and link the ADR in the PR description under _Architecture Decision Record_.
4. Review the ADR together with the code. Change status to `Accepted` on merge.
5. Add a row to the index below.

Keep each ADR to one decision and, ideally, one to two pages.

## Lifecycle

| Status                    | Meaning                                                           |
| ------------------------- | ----------------------------------------------------------------- |
| Proposed                  | Drafted, under review (use in the PR)                             |
| Accepted                  | In effect                                                         |
| Deprecated                | No longer relevant; kept for history                              |
| Superseded by ADR-NNNN    | Replaced; the old ADR links forward, the new one links back       |

Never rewrite an accepted ADR to change the decision. Write a new ADR that supersedes it and update only the old one's status line.

## Index

| ADR                                                | Title                                   | Status   | Date       |
| -------------------------------------------------- | --------------------------------------- | -------- | ---------- |
| [0000](./0000-adr-template.md)                     | ADR template                            | Template | —          |
| [0001](./0001-adopt-architecture-decision-records.md) | Adopt Architecture Decision Records | Accepted | 2026-12-24 |
| [0002](./0002-enforce-ai-guardrails-in-ci.md) | Enforce AI guardrails in CI | Accepted | 2026-12-24 |
| [0003](./0003-adopt-spec-driven-development.md) | Adopt spec-driven development | Accepted | 2026-12-24 |
| [0004](./0004-fit-the-template-to-a-github-action.md) | Fit the template to a GitHub Action | Accepted | 2026-12-24 |
| [0005](./0005-plain-javascript-no-dependencies.md) | Plain JavaScript, no runtime dependencies, no bundle | Accepted | 2026-12-24 |
| [0006](./0006-fixed-rules-no-ai.md) | Fixed rules, no AI calls | Accepted | 2026-12-24 |
| [0007](./0007-answers-name-the-diff.md) | An answer has to name what the diff contains | Accepted | 2026-12-24 |
| [0008](./0008-read-through-the-api.md) | Read through the API, settings from the base branch | Accepted | 2026-12-24 |
| [0009](./0009-vendor-the-cards.md) | Vendor the cards at a version, under their own licence | Accepted | 2026-12-24 |
| [0010](./0010-a-large-deck-a-light-gate.md) | A large deck, a light gate | Accepted | 2026-12-25 |
| [0011](./0011-shuffle-by-number.md) | Shuffle by the number of the pull request | Accepted | 2026-12-26 |
| [0012](./0012-the-ledger-travels-with-the-change.md) | The ledger travels with the change | Superseded by ADR-0014 | 2026-12-26 |
| [0013](./0013-one-command-for-every-other-pipeline.md) | One command for every other pipeline | Accepted | 2026-12-26 |
| [0014](./0014-the-gate-keeps-the-answers.md) | Answers in the pull request, kept by the gate | Superseded by ADR-0016 and ADR-0018 | 2026-12-31 |
| [0015](./0015-follow-up-when-an-answer-calls-for-it.md) | Follow up when an answer calls for it | Accepted | 2026-12-31 |
| [0016](./0016-answers-in-one-comment.md) | Questions and answers in one comment | Accepted | 2027-01-02 |
| [0017](./0017-who-has-to-answer.md) | Who has to answer is a setting, and a line says who did | Accepted | 2027-01-02 |
| [0018](./0018-the-ledger-as-git-notes.md) | The ledger as Git notes on the merged commits | Accepted | 2027-01-02 |

ADRs 0001 to 0003 come from the template and were decided there. The owner accepts a record by merging the pull request that marks it as accepted.

## Resources

- Michael Nygard, [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [adr.github.io](https://adr.github.io/)
- Related: [Architecture](../ARCHITECTURE.md) · [SDD Guide](../SDD_GUIDE.md)
