# ADR-0012: The ledger travels with the change

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Superseded by ADR-0014                 |
| **Date**       | 2026-12-26                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0008, ADR-0008, ADR-0014          |

## Context and problem statement

The owner wants the answers to stay in the repository for good, on the default branch, where everyone who can read the code can read them. Who writes them there, and when?

## Decision drivers

- One branch: no second long-lived branch for the ledger.
- The default branch is protected. Changes reach it through pull requests only (CONSTITUTION-18).
- The gate needs no permission to write to the repository (REQ-0006-10).
- Two pull requests must not conflict because of the ledger.

## Considered options

1. **The pull request adds a file with its answers, and the gate reads that file**
2. A workflow collects the answers after the merge and pushes them to the default branch
3. A workflow pushes them to a branch of their own
4. The description becomes the message of the squash commit

## Decision

**Chosen option:** 1. Behind the setting `ledger`, a pull request brings its answers in a new file, `known-unknowns/41-short-name.md`. The gate reads them there and no longer in the description, so there is one text and not two. It refuses to change, move or delete older entries.

### Consequences

**Positive**

- The answers are reviewed with the change, and merged in the same commit. `git log` and `git blame` lead from the code to them.
- No bot, no extra commit, no exception to the branch protection. It works for forks.
- One file for each pull request, so there is nothing to conflict on.

**Negative**

- A new commit is needed to correct an answer before the merge. Editing the description was quicker.
- No index. To read all answers to one card, search the folder.
- A revert takes the entry out as well, and the check refuses that. Keep the entry when you revert.
- Whoever can skip the check can rewrite an entry. That is on purpose: a secret or personal data has to be removable.
- An answer that everyone can read for years may make some people write less. The gate cannot see that, only a reviewer can.

## Validation

`test/unit/ledger.test.mjs` and the tests for REQ-0008 in `test/e2e/gate.test.mjs`. This repository keeps its own ledger.

## Pros and cons of the options

### 1. A file in the pull request

- Good: no permission, one commit. Bad: a file more to write.

### 2. A push after the merge

- Good: nothing to do for the author. Bad: a job that may write to the protected branch, and a second commit for each merge.

### 3. A branch of its own

- Good: leaves the default branch alone. Bad: a second long-lived branch, and nobody finds the answers.

### 4. The squash message

- Good: no code at all. Bad: needs one way of merging, mixes the answers with the rest of the description, and nothing checks what ends up there.
