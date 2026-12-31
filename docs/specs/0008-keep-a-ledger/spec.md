# SPEC-0008: Keep the answers in a ledger

| Field      | Value |
| ---------- | ----- |
| Status     | draft: what [ADR-0014](../../adr/0014-the-gate-keeps-the-answers.md) changes waits for approval. Requirements marked "(proposed)" have no code yet |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | ADR-0012, ADR-0014, SPEC-0001, SPEC-0004, SPEC-0005, SPEC-0010 |

## 1. Problem

The answers say what nobody checked when a change was made. That is most useful months later, when something breaks. By then they sit in the description of a closed pull request, outside the repository, where nobody looks. And an answer that is soon out of sight is easily written without care.

The first version asked the author to add a file with the answers. With the shuffle on, that takes a second push, because the questions are known only after the pull request is open.

## 2. Goals and non-goals

**Goals**

- The author answers in the description of the pull request, and nowhere else
- Every answer stays in the repository after the merge, and the gate puts it there
- Anyone who can read the repository can read the answers, and authors know that
- Nobody can quietly rewrite what was said

**Non-goals** (deliberately out of scope)

- Writing to the repository from the check. Only a second workflow may, after the merge (REQ-0006-10).
- Saving the answers outside GitHub. GitLab can do it with a project setting that is off by default. That comes later.
- An index file. Every pull request would change it, and they would conflict. Searching the folder does the same.
- Judging whether an old answer is still true.
- Finding old answers in other words. Only a reviewer can.

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As someone who looks into a failure, I want to read what the author did not know. |
| US-02 | P1 | As a maintainer, I want authors to answer with care, because the answer stays. |
| US-03 | P2 | As a maintainer, I want a protected default branch to stay protected. |
| US-04 | P1 | As an author, an agent or a person, I want to answer the drawn questions without another push. |

## 4. Requirements

- REQ-0008-01: The setting `ledger` MUST accept `true`, `false` or the path of a folder in the repository. `true` means `known-unknowns`. Without it nothing changes.
- REQ-0008-02: With a ledger, the gate MUST read the answers from the description, as it does without one. For one release it MUST also accept them from new Markdown files that the pull request adds to the folder. If both answer the same card, the description counts. The `README.md` of the folder is not an entry.
- REQ-0008-03: A pull request that changes, moves or deletes an existing entry MUST fail the check, also when every question is answered or the settings ignore the other files. The comment SHOULD give the command that brings the entry back, when both names are safe to paste into a shell.
- REQ-0008-04: With a ledger, a description or an entry that holds a secret of a known kind MUST fail the check, and neither the log nor the comment may repeat the secret.
- REQ-0008-05: The comment MUST tell the author to edit the description, and never to add a file. With a ledger it MUST also say that the answers stay in the repository after the merge.
- REQ-0008-06: A pull request that only adds entries MUST be skipped, so that anyone can add a correction.
- REQ-0008-07: An entry that cannot be read, and more than ten of them in one pull request, MUST give the result `error`.
- REQ-0008-08: An answer of more than eight words whose words are already in the ledger of the base branch when the check runs, under any card, MUST NOT count, and the comment MUST name the older entry. Case, punctuation and spacing make no difference. A bare "nothing" is not a copy.
- REQ-0008-09: If the older entries cannot be read, the log and the comment MUST say that nobody compared the answers with them. The check goes on.
- REQ-0008-10 (proposed): After a merge, a second and optional workflow MUST save the answers of each merged pull request as one new file in the folder. The file holds the title, the number, and each answer under the heading of its card. Nothing else from the description is saved. A pull request without answers gets no file.
- REQ-0008-11 (proposed): Right before it saves, the workflow MUST look for secrets again (REQ-0008-04). If it finds one, it MUST save nothing and fail.
- REQ-0008-12 (proposed): The workflow MUST NOT change an entry. If the number already has one, it leaves it alone and says so. Running it twice changes nothing.
- REQ-0008-13 (proposed): When several pull requests are merged at the same moment, every one of them MUST get its entry. If GitHub refuses a commit because the branch has moved, the workflow tries again.
- REQ-0008-14 (proposed): If an entry could not be saved, the workflow MUST fail and say why. It MUST be possible to start it by hand with the number of a merged pull request.
- REQ-0008-15 (proposed): The setting MUST also accept a branch for the ledger. The entries are then saved there and read from there. If a branch refuses the commit, the message MUST name this setting.
- REQ-0008-16 (proposed): The name of the file MUST consist of the number and of lower-case letters, digits and hyphens from the title. The message of the commit MUST hold no text from the pull request, because words such as "closes #12" have an effect there.
- REQ-0008-17 (proposed): If the ledger is on and no workflow on the base branch saves the answers, the comment MUST say that they will not be kept.

## 5. Acceptance criteria

- AC-0008-01 (REQ-0008-01): Given `"ledger": "../up"`, when the settings are read, then the gate stops and names `ledger`.
- AC-0008-02 (REQ-0008-02): Given a ledger and a description with every answer, when the gate runs, then it passes, and no file is needed. Given the answers in `known-unknowns/41-export.md` and an empty description, then it passes as well, for one release.
- AC-0008-03 (REQ-0008-03): Given a pull request that edits `known-unknowns/7-refund.md` and answers every question, when the gate runs, then it fails and names the file.
- AC-0008-04 (REQ-0008-04): Given a ledger and a description with a GitHub token, when the gate runs, then it fails, and the token is in neither the log nor the comment.
- AC-0008-05 (REQ-0008-05): Given a ledger and an open question, when the comment is read, then it says to edit the description and that the answers stay, and it names no file.
- AC-0008-06 (REQ-0008-06): Given a pull request with one new entry and nothing else, when the gate runs, then the result is `skipped`.
- AC-0008-07 (REQ-0008-07): Given an entry that GitHub does not return, when the gate runs, then the result is `error`.
- AC-0008-08 (REQ-0008-08): Given an answer that `known-unknowns/7-refund.md` already has, when the gate runs, then the question is open and the comment names that file.
- AC-0008-09 (REQ-0008-09): Given a ledger that GitHub does not return, when the gate runs with every answer, then it passes with a note.
- AC-0008-10 (REQ-0008-10): Given pull request 57, "Export orders", with two answers, a summary and `Closes #12`, when it is merged, then `known-unknowns/57-export-orders.md` has the title, the number and the two answers, and neither the summary nor `Closes #12`.
- AC-0008-11 (REQ-0008-11): Given a description that got a GitHub token after the last check, when the pull request is merged, then no file is saved, and the token is not in the log.
- AC-0008-12 (REQ-0008-12): Given `known-unknowns/57-export-orders.md`, when the workflow runs for 57 again, also after the title has changed, then there is no commit.
- AC-0008-13 (REQ-0008-13): Given three pull requests that are merged within a second, when their workflows end, then there are three new files.
- AC-0008-14 (REQ-0008-14): Given a merge whose message has `[skip ci]`, when somebody starts the workflow with its number, then the entry is there.
- AC-0008-15 (REQ-0008-15): Given a default branch that accepts pull requests only and no other branch in the settings, when a pull request is merged, then the workflow fails and names the setting.
- AC-0008-16 (REQ-0008-16): Given the title `../../x closes #12 @octocat`, when the entry is saved, then its name is `57-x-closes-12-octocat.md`, and the message of the commit has none of it.
- AC-0008-17 (REQ-0008-17): Given `"ledger": true` and only the workflow of the check, when the gate runs, then the comment says that the answers will not be kept.

## 6. Cross-cutting concerns

- **Accessibility:** Entries are plain Markdown with headings.
- **Security:** Entries are text from a pull request and are shown only through `src/domain/text.mjs`. The settings come from the base branch, so a pull request cannot turn the ledger off for itself. The workflow that writes runs after the merge, without a checkout, and runs nothing from the pull request (REQ-0006-10). Who reads an entry later, a person or an agent, reads text that an author wrote, not an instruction.
- **Privacy:** Entries stay in the history of the repository. The text for authors says so, and asks to leave out personal data.
- **Performance:** One request for all the older entries. After a merge, a few requests for each pull request and one commit.
- **Error states:** See REQ-0008-07, REQ-0008-09 and REQ-0008-14.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

For the owner. The code waits for the answers.

1. **Where does the ledger go when the default branch is protected?** GitHub will probably refuse the commit there. [NEEDS CLARIFICATION: may `ledger` name a branch of its own?] Recommended: yes, for example `"ledger": { "folder": "known-unknowns", "branch": "ledger" }`, and without a branch the workflow fails with a clear message. This repository needs it for its own ledger, and gives up "no second long-lived branch" from ADR-0012.
2. **What happens in tools where nothing can fetch the description?** [NEEDS CLARIFICATION: does the file stay there?] Recommended: yes. Jenkins, CircleCI, Azure DevOps and Bitbucket keep the file as a documented exception for now. Any of them can use `--description-file` once a team fetches the text.
3. **What happens to repositories that already use the ledger with files?** [NEEDS CLARIFICATION: for how long do both count?] Recommended: for one release, and the changelog says so. These repositories also have to add the second workflow, or their answers are no longer kept. REQ-0008-17 is there to tell them.

## 8. References

[ADR-0014](../../adr/0014-the-gate-keeps-the-answers.md) · [`src/domain/ledger.mjs`](../../../src/domain/ledger.mjs) · [Configuration](../../CONFIGURATION.md)
