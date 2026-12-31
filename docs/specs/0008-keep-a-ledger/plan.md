# Plan: SPEC-0008 Keep the answers in a ledger

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md), with REQ-0006-10 of [SPEC-0006](../0006-untrusted-input-and-failing-closed/spec.md) and REQ-0010-04 and -09 to -11 of [SPEC-0010](../0010-run-in-any-pipeline/spec.md) |
| ADR    | [ADR-0014](../../adr/0014-the-gate-keeps-the-answers.md) |
| Status | approved |

## 1. Approach

The check always reads the description. A second action in the same repository, `save/action.yml`, runs after a merge and writes the entries. Both run the same parser, so what the check accepted is what gets saved.

The command gets the description as a file. The setup for GitLab fetches it in the job.

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | The owner approved the ADR on 2026-12-31. Entries reach a protected `main` through a pull request. |
| Architecture (04–07) | Yes | No new layer: `domain/entry.mjs`, `app/save.mjs`, and more calls in `infra/github.mjs` |
| Security (08–11) | Yes | A second workflow gets `contents: write`. It runs after the merge and runs nothing from the pull request. |
| Quality (12–15) | Yes | |
| The gate (19–22) | Yes | GitHub's API only. On GitLab the job talks to its own server, not the command. |

## 3. Design

**From a push to its entries**

1. Read the settings at the tip of the default branch. Without `ledger` there is nothing to do.
2. Ask GitHub which merged pull requests the commits of the push belong to. A start by hand names one instead.
3. For each: find the answers in the description, look for secrets, and build the file (`domain/entry.mjs`).
4. If the number has an entry already, stop there.
5. Add the file to the default branch. "Is at … but expected …" means that the branch has moved: try again. Any other 409 is a refusal: go through a pull request.

**Through a pull request**

- The branch is always `ku-cards/entries`. GitHub creates a branch once and allows one open pull request for it, so two runs cannot open two.
- After adding the file, look once more: is the pull request still open, and is the file on its branch? If it was merged in between, start again.
- When the pull request is merged, the run for that merge deletes the branch, but only if the branch still points to the commit that was looked at (`updateRefs` with `beforeOid`). So a file that another run has just added is never deleted with it.

**Layers and files**

| Layer | New or changed |
| ----- | -------------- |
| domain | `entry.mjs` (new): name and text of a file. `ledger.mjs`, `event.mjs`, `judge.mjs`: answers from the description first, secrets in it, the event of a push |
| app | `save.mjs` (new). `gate.mjs`: description with a ledger, and whether a workflow saves |
| infra | `github.mjs`: the calls that write. `runner.mjs`: inputs of the second action. `terminal.mjs`: `--description-file` |
| ui | `comment.mjs`, `report.mjs`: where to answer |
| entry points | `src/save.mjs` and `save/action.yml` (new) |

## 4. Testing strategy

| Requirement | Unit | E2E |
| ----------- | ---- | --- |
| REQ-0008-02, -04, -05, -08, -17 | judge, comment | the action against the local GitHub |
| REQ-0008-10, -11, -12, -16 | entry | the second action against the local GitHub |
| REQ-0008-13, -14, -15 | save, with an API that refuses, moves and merges in between | the same |
| REQ-0006-10 | both workflow templates | |
| REQ-0010-09, -10 | report | the command |
| REQ-0010-11 | | the lines of the setup against a local server |

A random test writes an entry and reads it back: the answers have to be the same.

By hand, in a private scratch repository: a merge that saves directly, the way through a pull request, and three merges at once while that pull request is merged.

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| GitHub words a refusal differently one day | Low | Medium | Only the words for "moved" lead to another try. Anything unknown goes through a pull request or fails, and never counts as saved. |
| The setting that lets workflows open pull requests is off | High | Low | The run fails, names the setting, and links to the page that opens it by hand. The entry is on the branch. |
| A repository turns the ledger on and forgets the second workflow | Medium | Medium | The comment says so on every pull request (REQ-0008-17). |
| A secret in a description that was fine before | Low | Low | Only with a ledger. The message says what to do. |

## 6. Rollout and rollback

A minor version before 1.0, with a note in the changelog. Repositories with a ledger have to add the second workflow. New files in a pull request still count for this one release.

It can turn a green check red in one case: a ledger is on, and the description holds a secret of a known kind.

To go back, pin the version before. Entries that are saved stay as they are.

## 7. Documentation to update

- [x] `docs/CONFIGURATION.md`, `docs/ARCHITECTURE.md`, `docs/API_PATTERNS.md`, `docs/ERROR_HANDLING.md`, `docs/components/pull-request-comment.md`
- [x] `sdd.yaml` and the schema
- [x] `README.md`, the templates for authors, and the README of the folder
- [x] `CHANGELOG.md`
- The install prompt comes in a pull request of its own.
