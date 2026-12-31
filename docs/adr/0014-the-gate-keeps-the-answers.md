# ADR-0014: Answers in the pull request, kept by the gate

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Proposed                               |
| **Date**       | 2026-12-31                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product, security                      |
| **Related**    | SPEC-0008, SPEC-0006, SPEC-0010, ADR-0008, ADR-0013, CONSTITUTION-18. Replaces ADR-0012 once it is accepted |

## Context and problem statement

With the ledger on, the author has to add a file with the answers ([ADR-0012](./0012-the-ledger-travels-with-the-change.md)). With the shuffle on as well, the questions are known only after the pull request is open, so that file needs a second push. The owner has decided two things: the author, an agent or a person, answers in the pull request, and the gate saves the answers by itself. How does the gate save them, and with which rights?

## Decision drivers

- Nobody writes a ledger file by hand, and one push is enough.
- The check runs on text from strangers. It keeps its two permissions.
- No entry gets lost, also when two pull requests are merged at the same moment.
- Pull requests from forks count too.
- `main` is protected. Changes reach it through pull requests (CONSTITUTION-18).

## Considered options

What starts the job that saves the answers:

1. **A push to the branch that the change is merged into**
2. `pull_request_target`, when a pull request is closed
3. `pull_request`, when a pull request is closed
4. Leave it as it is: a file in the pull request (ADR-0012)

## Decision

**Chosen option:** 1, in a workflow of its own.

- **The check** always reads the description, also with a ledger. An edit starts it again. It still refuses changes to older entries, secrets of a known kind, and answers copied from the ledger.
- **A second workflow**, which is optional, runs after the merge. It finds the pull requests behind the new commits, reads their descriptions, and saves the answers of each as one new file, such as `known-unknowns/57-export-orders.md`. It needs `contents: write` and `pull-requests: read`, no checkout, and nothing from the pull request but its text.
- **It can be started by hand** with the number of a pull request, for an entry that is missing.
- **Outside GitHub** the command gets the description as a file, `--description-file <path>`. The pipeline fetches the text and the command still talks to no server (CONSTITUTION-20). Saving the answers there comes later.

**Why not `pull_request_target`.** It was the first idea. Since 2 December 2026 [GitHub blocks it by default in public repositories](https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2). Every public repository would have to allow an event that GitHub warns about, to save a text file. A push has the same rights, runs only what is already merged, and is not blocked.

**What this means for CONSTITUTION-18.** The Constitution is about this repository, and its `main` accepts pull requests only. So the ledger of this repository goes to a branch of its own, and CONSTITUTION-18 stays as it is. In another repository, a commit by the gate on the default branch is for its owner to allow. ADR-0012 wanted no second long-lived branch. This decision gives that up where the default branch is protected.

### Consequences

**Positive**

- One push. The author answers the drawn questions by editing the description.
- The same way to answer with and without a ledger, so there can be one text for authors.
- A revert no longer takes the entry out.
- The file keeps what the description said when the change was merged. The description can still be edited later.

**Negative**

- A workflow with `contents: write`, which this project has avoided so far. It runs the code of the gate and nothing from the pull request.
- The entry is no longer part of the commit that it is about. The number in its name leads from one to the other.
- One more commit for each merge. On the default branch it makes every open pull request older, and starts tools outside GitHub Actions that listen to pushes. A branch of its own avoids both.
- `[skip ci]` in the message of the merge stops this workflow too. Then somebody has to start it by hand.
- Whoever turns the ledger on and forgets the second workflow keeps nothing. The comment has to say so.
- The author can edit the description between the last check and the save. So the save looks for secrets once more.

## Validation

**Read in the documentation, or measured:**

- A push made with `GITHUB_TOKEN` starts no new workflow run, so the workflow cannot start itself ([GitHub](https://docs.github.com/en/actions/concepts/security/github_token)).
- By default only one run can wait in a concurrency group, and a newer one cancels it ([GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#concurrency)). Such a group would lose entries when three pull requests are merged at once. So there is none, and a refused commit is tried again.
- 60 commits on the default branches of five public repositories: 53 led back to exactly one merged pull request. The other 7 had none, 4 releases and 3 merges from private forks.

**Not tested yet.** To be tried in a scratch repository before the code is written:

1. The way from a push to its pull requests, for a merge, a squash, a rebase, a merge queue and a fork.
2. What GitHub answers when a protected branch refuses the commit, and how that differs from a branch that has moved.
3. Three merges within a second.
4. On GitLab, that running a job again reads the edited description, and what the built-in token may read when the merge request comes from a fork.

## Pros and cons of the options

### 1. A push to the branch

- Good: can write also when the change came from a fork, runs merged code only, is not blocked. Bad: has to look up the pull request, and `[skip ci]` stops it.

### 2. `pull_request_target`

- Good: knows the pull request, and `[skip ci]` does not stop it. Bad: blocked by default in public repositories, and the event behind many real attacks on workflows (ADR-0008).

### 3. `pull_request`

- Good: knows the pull request. Bad: its token is read-only for forks and Dependabot, and `[skip ci]` stops it.

### 4. A file in the pull request

- Good: no permission, one commit, reviewed with the change. Bad: a file to write by hand and a second push, which is what the owner wants to end.

## Follow-ups

- [ ] The owner answers the three questions in the [spec](../specs/0008-keep-a-ledger/spec.md#7-open-questions)
- [ ] On approval: this record to `Accepted`, ADR-0012 to `Superseded by ADR-0014`, and the index
- [ ] With the code: `sdd.yaml`, the schema, the templates and the reference docs that the plan lists
