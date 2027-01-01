# ADR-0018: The ledger as Git notes on the merged commits

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2027-01-02                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product, security                      |
| **Related**    | SPEC-0008, SPEC-0006, ADR-0016, CONSTITUTION-18. Replaces ADR-0014 |

## Context and problem statement

With ADR-0014 the gate writes the answers as a file on the default branch. Where that branch is protected, the file needs a pull request, and that pull request needs an approval, a CI run and a merge. In this repository the answers of three pull requests took exactly that. The owner does not want a second pull request for text that belongs to a change that is merged already.

Where can the answers go, so that they are in the repository and need none of this?

## Decision drivers

- No second pull request, no commit on a branch, no CI run, no deployment.
- In the repository, readable by whoever can read the code, also years later and without the gate.
- No second long-lived branch (the owner, ADR-0014).
- `main` stays protected, without an exception for a bot (CONSTITUTION-18).
- No entry gets lost when pull requests are merged at the same moment.

## Considered options

1. **Git notes on the merged commits, in `refs/notes/ku-cards`**
2. A file on the default branch, and the gate may pass the branch rules
3. A file that the gate adds to the branch of the pull request, before the merge
4. The message of the merge commit
5. A branch, a wiki, an issue or a release that collects them
6. Leave them in the comments

## Decision

**Chosen option:** 1.

A Git note is text that is attached to a commit without changing it. Git has had notes since 2009, and every installation can read them. They are stored under a name of their own, next to the branches and the tags. So branch rules, workflows, previews and deployments do not see them.

- **After a merge** the optional workflow finds the pull requests behind the new commits, reads their answers, and adds one note to each merge commit: title, number, address, and each answer with who wrote it.
- **The note leads from the code to the answer.** `git blame` names the commit, and `git log --notes=ku-cards` shows what its author did not know.
- **Several merges at once.** Each note is a commit on the one before. GitHub refuses one that comes too late, and the workflow builds it again on the newer one. It never forces.
- **It needs less than before:** `contents: write` to add the note, and `pull-requests: read`. The setting that lets workflows open and approve pull requests is no longer needed.
- **Old entries stay.** Files in the folder of the ledger are still protected and compared with new answers. A file that a pull request adds itself counts as an entry, which pipelines outside GitHub need.

### Consequences

**Positive**

- Nobody has to merge, approve or wait for anything.
- The answer hangs on the commit that it is about, also with squash and rebase.
- Nothing starts: no workflow, no preview, no deployment.

**Negative**

- **GitHub does not show a note next to its commit,** since 2014. It lists all of them at `/commits/refs/notes/ku-cards`, but no menu leads there. So the comment of the gate has the link, and so has the log of the workflow.
- **A clone does not bring them along.** It takes one command, `git fetch origin refs/notes/ku-cards:refs/notes/ku-cards`, or one line in the settings of Git.
- **Whoever may write to the repository can rewrite them,** as with any ref that no rule protects. Their history shows it, unless somebody replaces that as well.
- **A fork or a mirror may leave them out.** A move to another host takes them along only when somebody says so.
- Notes hang on commits of the default branch. If somebody rewrites that branch, they lose their place, but not their text.
- `[skip ci]` in the message of the merge stops this workflow too. Then somebody starts it by hand.

## Validation

Tried on 2027-01-02 in a private scratch repository, before the code was written:

- The built-in token with `contents: write` can create `refs/notes/ku-cards` through the API, from a blob, a tree and a commit. Git reads the result as an ordinary note.
- Writing it started no workflow.
- One GraphQL question returns all notes, so the check can compare new answers with them.

And with the code of this change, in the same repository:

- Three pull requests were merged within ten seconds. Each merge commit got its note, on top of a note that was there already, and `git log --notes=ku-cards` shows them in a clone.
- No pull request was opened, and no commit was added to the default branch. The notes started no workflow.
- GitHub lists the notes at `/commits/refs/notes/ku-cards`. That page is a convenience: nothing else depends on it.

## Pros and cons of the options

### 1. Git notes

- Good: see above. Bad: hard to find unless something links to them.

### 2. A file, and the gate may pass the branch rules

- Good: a folder that everyone sees. Bad: the built-in token cannot be given that right. It takes an app or a key with the right to write to a protected branch, which is more than this project asks of anyone. And every merge is followed by one more commit, which starts CI and a deployment in many repositories.

### 3. Onto the branch of the pull request

- Good: merged with the code. Bad: every required check runs again for it, approvals go stale, and it does not work for forks. See ADR-0014.

### 4. The message of the merge

- Good: in the commit itself. Bad: whoever merges writes it, and a rebase has none. See ADR-0014.

### 5. A branch, a wiki, an issue or a release

- Good: GitHub shows all of them. Bad: a long-lived branch is ruled out. The others are not in the repository, so a clone never has them, and anyone with the right can edit them without a trace.

### 6. Leave them in the comments

- Good: nothing to do, and that is the default. Bad: outside the repository, and gone with the host.
