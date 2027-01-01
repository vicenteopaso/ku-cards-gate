# Feature Specs

One folder per feature or significant change: `docs/specs/NNNN-short-slug/` containing `spec.md`, `plan.md`, and `tasks.md`.

The process is defined in [`../SDD_GUIDE.md`](../SDD_GUIDE.md). Start a new spec by copying [`_template/`](./_template/) (or run `/new-spec` in Claude Code).

## Rules

- Numbers are sequential and never reused. The next number is the highest number in the index below plus one.
- Tier 0 changes (typos, patch bumps, no-behavior refactors) do not need a spec.
- Tier 2 changes also need an ADR; link it from the plan.
- Set the status in the spec header when it changes, and update the index in the same PR.

## Statuses

| Status        | Meaning                                              |
| ------------- | ---------------------------------------------------- |
| `draft`       | Being written; open questions allowed               |
| `approved`    | Clarified and reviewed; ready to plan or implement  |
| `implemented` | Shipped; acceptance criteria demonstrated           |
| `superseded`  | Replaced by a later spec (link to it in the header) |

## Index

| #   | Title | Status | Tier | Links |
| --- | ----- | ------ | ---- | ----- |
| 0001 | [Find the answers](./0001-find-the-answers/spec.md) | implemented | 1 | ADR-0007, ADR-0016 |
| 0002 | [Detect what the diff contains](./0002-detect-what-changed/spec.md) | implemented | 1 | ADR-0006, ADR-0010 |
| 0003 | [Judge the answers next to the diff](./0003-judge-the-answers/spec.md) | implemented | 1 | ADR-0006, ADR-0007, ADR-0010 |
| 0004 | [Show the answers to the reviewer](./0004-show-the-answers/spec.md) | implemented | 1 | ADR-0009, ADR-0016 |
| 0005 | [Settings and modes](./0005-settings-and-modes/spec.md) | implemented | 2 | ADR-0008 |
| 0006 | [Untrusted input and failing closed](./0006-untrusted-input-and-failing-closed/spec.md) | implemented | 2 | ADR-0005, ADR-0008, ADR-0016, ADR-0018 |
| 0007 | [Shuffle the questions](./0007-shuffle-the-questions/spec.md) | implemented | 2 | ADR-0011 |
| 0008 | [Keep the answers in a ledger](./0008-keep-a-ledger/spec.md) | implemented | 2 | ADR-0012, ADR-0014, ADR-0018 |
| 0009 | [Install with an agent](./0009-install-with-an-agent/spec.md) | implemented | 1 | – |
| 0010 | [Run in any pipeline](./0010-run-in-any-pipeline/spec.md) | implemented | 2 | ADR-0013, ADR-0018 |
| 0011 | [Follow up on an answer that calls for action](./0011-follow-up-on-an-answer/spec.md) | implemented | 2 | ADR-0015 |
| 0012 | [Say who has to answer](./0012-who-answers/spec.md) | implemented | 2 | ADR-0017 |
| 0013 | [An answer brings the check up to date](./0013-an-answer-updates-the-check/spec.md) | implemented | 2 | ADR-0016 |

Tasks files are left out, because the work they would list is done.
