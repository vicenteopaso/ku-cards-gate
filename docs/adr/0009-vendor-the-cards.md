# ADR-0009: Vendor the cards at a version, under their own licence

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Proposed                               |
| **Date**       | 2026-12-24                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Dependencies, licensing                |
| **Related**    | SPEC-0004, ADR-0005                    |

## Context and problem statement

The questions live in the [ku-cards](https://github.com/vicenteopaso/ku-cards) repository. The gate needs them at run time and shows their pictures. The cards are free to use, not to sell. The code of the gate is open source.

## Decision drivers

- One source for the questions.
- A run must not depend on another download.
- Nobody should think that the MIT licence covers the cards.

## Considered options

1. **A copy at one version, with checksums**
2. Download at run time
3. An npm package or a Git submodule

## Decision

**Chosen option:** 1.

- `vendor/ku-cards/` holds `cards.json` at one version. `scripts/sync-cards.mjs` updates it, and `pnpm check` fails if a file was changed by hand.
- Pictures are linked from ku-cards at the tag of that version. They can be turned off, and the comment is complete without them.
- Detectors belong to a trigger such as `dependency`, not to a number such as KU-01. The name of the deck and its prefix come from `cards.json`.
- The vendored files are under CC BY-NC 4.0 with an additional permission. A README in that folder says so, and the texts are next to it. **The wording of the additional permission has not been reviewed by a lawyer.**

### Consequences

**Positive**

- A change in wording reaches users only with a new version of the gate.

**Negative**

- Whoever forks the gate to sell it has to replace the cards.
- Two licences in one repository need explaining. [LICENSE-NOTES](../../LICENSE-NOTES.md) does that.

## Validation

- `pnpm check` compares checksums. A unit test makes sure the licence files are present.

## Pros and cons of the options

### 1. A copy with checksums

- Good: reproducible. Bad: has to be updated.

### 2. Download at run time

- Good: always current. Bad: can fail, and questions change without a new version.

### 3. Package or submodule

- Good: standard. Bad: actions are not installed, and submodules are not fetched for them.
