# ADR-0014: Answers in the pull request, kept by the gate

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Superseded by ADR-0016 (where the answers are) and ADR-0018 (how they are kept) |
| **Date**       | 2026-12-31                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product, security                      |
| **Related**    | SPEC-0008, SPEC-0006, SPEC-0010, ADR-0008, ADR-0013, ADR-0015, CONSTITUTION-18. Replaces ADR-0012 |

## Context and problem statement

With the ledger on, the author has to add a file with the answers ([ADR-0012](./0012-the-ledger-travels-with-the-change.md)). With the shuffle on as well, the questions are known only after the pull request is open, so that file needs a second push. The owner has decided two things: the author, an agent or a person, answers in the pull request, and the gate saves the answers by itself. Where do the answers go, when, and with which rights?

## Decision drivers

- Nobody writes a ledger file by hand, and one push is enough.
- Everything ends up on the default branch. No second long-lived branch, for the ledger or for anything else.
- `main` is protected. Changes reach it through pull requests (CONSTITUTION-18).
- The check runs on text from strangers. It keeps its two permissions.
- No entry gets lost, also when two pull requests are merged at the same moment. Pull requests from forks count too.

## Considered options

1. **After the merge, onto the default branch.** Directly where it accepts a commit, otherwise through a short pull request
2. Before the merge, as a commit of the gate on the branch of the pull request
3. After the merge, onto a branch of its own
4. In the message of the merge
5. Leave it as it is: a file that the author adds (ADR-0012)

## Decision

**Chosen option:** 1.

- **The check** always reads the description, also with a ledger. An edit starts it again. It still refuses changes to older entries, secrets of a known kind, and answers copied from the ledger.
- **A second workflow**, which is optional, runs after the merge. It finds the pull requests behind the new commits, reads their descriptions, and saves the answers of each as one new file, such as `known-unknowns/57-export-orders.md`.
- **Where the default branch accepts a commit**, the file is there seconds after the code.
- **Where it accepts pull requests only**, the workflow opens one. There is never more than one: later entries join it until somebody merges it, and its branch goes with the merge. This repository works that way, so nothing reaches `main` outside a pull request, and CONSTITUTION-18 stays as it is.
- **It can be started by hand** with the number of a pull request, for an entry that is missing.
- **Outside GitHub** the command gets the description as a file, `--description-file <path>`. The pipeline fetches the text and the command still talks to no server (CONSTITUTION-20). Tools where nothing can fetch it keep the file of ADR-0012 for now. Saving the answers there comes later.
- **For one release**, answers count in the description and in a new file, for repositories that already keep a ledger.

**Why not in the same merge as the code.** The questions are drawn when the pull request is open, so the answers always come after the first push. Whoever adds them to the branch makes a new commit, and every required check has to run again. When the gate does it with the built-in token, GitHub also [holds those runs until a person approves them](https://docs.github.com/en/actions/concepts/security/github_token). Each later edit of an answer would repeat both. The gate cannot write to a fork at all. The message of the merge avoids all of this, but `main` here takes rebase merges only, and those have no message of their own.

**What starts the second workflow.** A push to the default branch. `pull_request_target` was the first idea. Since 2 December 2026 [GitHub blocks it by default in public repositories](https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2). `pull_request` gives forks and Dependabot a token that can only read. A push has the rights, runs only what is already merged, and is not blocked.

### Consequences

**Positive**

- One push. The author answers the drawn questions by editing the description.
- The same way to answer with and without a ledger, so there can be one text for authors.
- One branch, and no exception to its protection.
- A revert no longer takes the entry out.
- The file keeps what the description said when it was saved. The description can still be edited later.

**Negative**

- The entry is not in the commit that it is about. The number in its name leads from one to the other.
- With a protected default branch, somebody has to merge the pull request with the entries. GitHub holds its checks until a person approves them, once for each pull request with entries and not once for each change.
- A workflow with `contents: write` and `pull-requests: write`, which this project has avoided so far. It runs the code of the gate and nothing from the pull request.
- To open a pull request, it needs the setting "Allow GitHub Actions to create and approve pull requests". It is off by default in personal repositories, and it also lets other workflows approve. Without it, the workflow leaves a link to open the pull request by hand.
- The other required checks of the repository run on that pull request too. One that reads the description, such as `pr-template-check` here, has to let it through. The gate itself already skips a pull request that only adds entries (REQ-0008-06).
- `[skip ci]` in the message of the merge stops this workflow too. Then somebody has to start it by hand.
- Whoever turns the ledger on and forgets the second workflow keeps nothing. The comment has to say so.
- The author can edit the description between the last check and the save. So the save looks for secrets once more.

## Validation

**Read in the documentation, or measured:**

- A push made with the built-in token starts no new workflow run, so the workflow cannot start itself ([GitHub](https://docs.github.com/en/actions/concepts/security/github_token)).
- By default only one run can wait in a concurrency group, and a newer one cancels it ([GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#concurrency)). Such a group would lose entries when three pull requests are merged at once. So there is none, and a refused commit is tried again.
- 60 commits on the default branches of five public repositories: 53 led back to exactly one merged pull request. The other 7 had none, 4 releases and 3 merges from private forks.

**Tried on 2026-12-31** in a private scratch repository, with a small workflow that did only this:

- **From a push to its pull requests.** One merge, five squashes and a rebase of two commits: every commit led to its pull request on the first request, a second or two after the merge.
- **A push that merges a fork** gives its workflow a token that can write. Not tried with a fork of our own, but it is in the public logs of others: [`contents: write`](https://github.com/withastro/astro/actions/runs/52844922385) in withastro/astro, and [both permissions](https://github.com/TanStack/query/actions/runs/52842387034) in TanStack/query.
- **A merge queue.** Not tried, because personal repositories have none. In rust-lang/cargo, which uses one, 12 of 12 commits led to one merged pull request.
- **A branch that has moved** answers 409 with "is at … but expected …". It happened once in seven merges, and the second attempt got through.
- **Four merges at once.** GitHub itself takes one and refuses the others with "Base branch was modified". With retries, the other three landed within seven seconds. Every pull request had its entry.
- **Opening a pull request without the setting** answers 403, "GitHub Actions is not permitted to create or approve pull requests." With the setting it opens, and its checks wait for a person.
- **After the pull request with the entries is merged**, the workflow runs for that one too. It has no answers, so nothing is saved (REQ-0008-10).

**Tried on the same day with the finished code**, in the same repository, as `uses: vicenteopaso/ku-cards-gate/save@<commit>`:

- **One push.** The check failed with three drawn questions. An edit of the description started it again, and it passed.
- **Four merges at once**, onto a default branch that takes commits: four entries.
- **A default branch that refuses.** This was simulated: the copy of the gate there said no for `main`. Three merges at once gave one pull request with three entries. Then three more were merged within seconds of that pull request, which went in by rebase. A new pull request opened with exactly these three, and no entry was lost.
- **After the last one was merged**, the branch was gone. The built-in token may remove it with `updateRefs`.
- **Without the setting** the run failed, named the setting and gave a link that opens the pull request by hand. With the setting on again, a start by hand opened it.
- **A token in a description** failed the check, and after the merge nothing was saved for that pull request.

**A real protected branch,** after this record was written. `main` of this repository has a ruleset that takes pull requests only. After pull request 17 was merged, the workflow [was refused and opened one](https://github.com/vicenteopaso/ku-cards-gate/actions/runs/52988962998) with its answers, and those of pull request 19 joined it. Its checks waited until the owner approved the run, because a workflow had opened it.

**Only read, not tried: other words of a refusal.** Private repositories on GitHub Free have neither rulesets nor protected branches. Reports by others say 409 as well, with other words: "Repository rule violations found" for a ruleset ([one](https://github.com/noeljackson/supplychain/issues/82), [two](https://github.com/carina-rs/carina/issues/4463)) and "Changes must be made through a pull request" for a protected branch ([one](https://github.com/btkrausen/terraform-codespaces/issues/4), [two](https://github.com/s3ba-b/veya/issues/112)). So the workflow tries again only when the words say that the branch has moved, and takes every other 409 as a refusal.

**Not tested yet:** GitLab. That running a job again reads the edited description, and what the built-in token may read when the merge request comes from a fork. It needs a project there.

## Pros and cons of the options

### 1. After the merge, onto the default branch

- Good: one push for the author, one branch, works for forks. Bad: a second commit, and where the branch is protected a pull request now and then.

### 2. A commit of the gate on the branch of the pull request

- Good: merged with the code, and reviewed with it. Bad: every check runs twice and waits for a person, approvals can go stale, the author's own copy of the branch falls behind, and forks are left out.

### 3. A branch of its own

- Good: leaves the default branch alone. Bad: a second long-lived branch, which the owner rules out. This is trunk-based development.

### 4. The message of the merge

- Good: in the same commit, no workflow, no permission. Bad: only with squash or merge commits and the right setting, holds the whole description, whoever merges can change it, and there is no folder to read.

### 5. A file that the author adds

- Good: no permission, reviewed with the change. Bad: a file to write by hand and a second push, which is what the owner wants to end.

## Follow-ups

- [x] The owner has decided: no long-lived branch, the file stays where nothing can fetch the description, and both ways count for one release
- [x] On approval: this record to `Accepted`, ADR-0012 to `Superseded by ADR-0014`, and the index
- [x] With the code: `sdd.yaml`, the schema, the templates and the reference docs that the plan lists
