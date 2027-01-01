# Plan: SPEC-0008 Keep the answers in a ledger

| Field  | Value |
| ------ | ----- |
| Spec   | [spec.md](./spec.md), with REQ-0006-10 of [SPEC-0006](../0006-untrusted-input-and-failing-closed/spec.md) |
| ADR    | [ADR-0018](../../adr/0018-the-ledger-as-git-notes.md), in place of [ADR-0014](../../adr/0014-the-gate-keeps-the-answers.md) |
| Status | approved |

## 1. Approach

An action of its own, `save/action.yml`, runs after a merge. It reads the comments with the same rules as the check, so what the check accepted is what stays. It writes one Git note to the commit of the merge, through the API and without a checkout.

## 2. Constitution check

| Invariant group | Complies? | Notes |
| --------------- | --------- | ----- |
| Governance (01–03, 16–18) | Yes | Nothing reaches `main`, protected or not. The notes are next to the branches. |
| Architecture (04–07) | Yes | No new layer. `infra/store.mjs` is the only module that writes to a repository. |
| Security (08–11) | Yes | `contents: write` in a workflow that runs after the merge, and runs nothing from the pull request. One permission less than before. |
| Quality (12–15) | Yes | |
| The gate (19–22) | Yes | GitHub's API only |

## 3. Design

**From a push to its notes**

1. Read the settings at the tip of the default branch. Without `ledger` there is nothing to do.
2. Ask GitHub which merged pull requests the commits of the push belong to. A start by hand names one instead.
3. For each: read the comments, take the answers that count, look for secrets, and build the text (`domain/entry.mjs`).
4. If the commit of the merge has a note, stop there.
5. Add the note: a tree on top of the newest one, a commit, and `refs/notes/ku-cards` moved to it without force. If GitHub refuses because another note was faster, start again from step 4, up to twelve times.

**What a note looks like in Git.** A file in the tree of `refs/notes/ku-cards`, with the full SHA of the commit as its name. Git spreads notes over folders when there are many, and reads both forms. So does `hasNote`.

**How the check compares.** One GraphQL question brings all notes, and one the older files of the folder. `domain/ledger.mjs` compares the words of an answer with both.

## 4. Testing strategy

| Requirement | Unit | E2E |
| ----------- | ---- | --- |
| REQ-0008-02, -04, -05, -08, -17 | judge, ledger, comment | the check against the local GitHub |
| REQ-0008-10, -11, -12, -16 | entry | the action that keeps the answers, against the local GitHub |
| REQ-0008-13, -14, -15 | save, with an API that refuses, and several savers at once | the same |
| REQ-0006-10 | the workflow templates | |

By hand, in a private scratch repository: a merge, a second one on top of it, and `git log --notes=ku-cards` in a clone. The results are in [ADR-0018](../../adr/0018-the-ledger-as-git-notes.md#validation).

## 5. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Nobody knows that there are notes | High | Medium | The comment of the gate links to the page that lists them. The log of the workflow, the README of the folder, the text for agents and the install prompt all have the command. |
| Somebody rewrites or deletes the notes | Low | Medium | The history of the notes shows a rewrite. Rules for refs under `refs/notes` do not exist on GitHub. The comments on the pull request remain. |
| Thousands of notes make the question to GitHub slow | Low | Low | If they cannot be read, the check says that nobody compared, and goes on (REQ-0008-09). |
| A repository turns the ledger on and forgets the workflow | Medium | Medium | The comment says so on every pull request (REQ-0008-17). |

## 6. Rollout and rollback

A minor version before 1.0, with a note in the changelog. Repositories with a ledger replace `ku-cards-save.yml`. Entries that are files stay, and are protected and compared as before.

To go back, pin the version before and put its workflow back. Notes that are there stay, and nothing reads them then.

## 7. Documentation to update

- [x] `docs/CONFIGURATION.md`, `docs/ARCHITECTURE.md`, `docs/API_PATTERNS.md`, `docs/ERROR_HANDLING.md`, `docs/SECURITY_POLICY.md`
- [x] `sdd.yaml`
- [x] `README.md`, the text for authors, the README of the folder and the install prompt
- [x] `CHANGELOG.md`
