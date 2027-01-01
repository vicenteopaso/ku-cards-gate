# Plan: SPEC-0013 An answer brings the check up to date

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md), with REQ-0004-02, -03 and -10 of [SPEC-0004](../0004-show-the-answers/spec.md) |
| ADR    | [ADR-0016](../../adr/0016-answers-in-one-comment.md) |
| Status | approved |

## 1. Approach

A third action, `answer/action.yml`, in a workflow on `issue_comment`. It runs the same gate as the check. The comment is then up to date, and what is left is the check on the pull request. GitHub lets a token with `actions: write` run an old run again, under the same name and commit. So the second action compares verdicts and does that when they differ.

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | The owner asked for it on 2027-01-02. |
| Architecture (04–07) | Yes | `app/answer.mjs` calls `app/gate.mjs`. `infra/runs.mjs` is the only module that starts a run. |
| Security (08–11) | Yes | `actions: write` in a workflow from the default branch, without a checkout and without `run:`. Who may answer is checked before an answer counts. |
| Quality (12–15) | Yes | |
| The gate (19–22) | Yes | The check itself still decides. This action never reports a pass on its own. |

## 3. Design

1. The condition of the job: the comment is on a pull request and has a card number in it. What the gate writes itself starts nothing, because GitHub starts no workflow for its token.
2. Read the pull request, and wait until the newest run of the check has ended. One that is under way writes to the same comment.
3. Run the gate. It reads all comments, updates its own, and folds those that hold nothing but answers.
4. Compare. Red and all answered: run the failed jobs again. Green and something open: run the whole workflow again, because there is no failed job. The same: nothing.

**Why not report a check of its own.** A second check with the same name confuses the branch rules, and it would need `checks: write`. With a run of the real one there is one truth.

**One at a time.** `concurrency` with the number of the pull request, on the job and not on the workflow, so that a comment about something else does not push a waiting answer out.

## 4. Testing strategy

| Requirement | Unit | E2E |
| ----------- | ---- | --- |
| REQ-0013-01, -02, -03 | answer | the action against the local GitHub |
| REQ-0013-04, -05 | answer, with runs that are slow, missing or refused | the same |
| REQ-0013-06 | what each entry point loads | |

By hand, in a private scratch repository: an answer, an edit, a deletion, a push with an answer right after it. The results are in [ADR-0016](../../adr/0016-answers-in-one-comment.md#validation).

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| The second workflow is missing | Medium | Medium | The check still reads the comments. Running it again by hand is enough. The set-up, the changelog and the prompt name the file. |
| Somebody floods a pull request with card numbers | Low | Low | One job at a time for each pull request, and newer ones replace those that wait |
| Other jobs in the file of the check run again too | Medium | Low | The workflow and the guide say to keep it in a file of its own |

## 6. Rollout and rollback

A minor version before 1.0. Repositories add one file. To go back, pin the version before, delete that file, and put the answers into the description again.

## 7. Documentation to update

- [x] `docs/CONFIGURATION.md`, `docs/ARCHITECTURE.md`, `docs/API_PATTERNS.md`, `docs/ERROR_HANDLING.md`, `docs/SECURITY_POLICY.md`
- [x] `README.md`, the text for authors, the install prompt
- [x] `CHANGELOG.md`
