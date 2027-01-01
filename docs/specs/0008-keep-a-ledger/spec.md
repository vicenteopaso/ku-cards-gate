# SPEC-0008: Keep the answers in a ledger

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | ADR-0012, ADR-0014, ADR-0018, SPEC-0001, SPEC-0004, SPEC-0005, SPEC-0010, SPEC-0011, SPEC-0012 |

## 1. Problem

The answers say what nobody checked when a change was made. That is most useful months later, when something breaks. By then they sit below a closed pull request, outside the repository, where nobody looks. And an answer that is soon out of sight is easily written without care.

The first version asked the author to add a file. The second wrote that file after the merge, and where the default branch is protected it took one more pull request to get it there. That pull request had to be approved, ran CI, and stood for nothing but text that was merged already.

## 2. Goals and non-goals

**Goals**

- Every answer stays in the repository, with the commit that it is about, and the gate puts it there after the merge
- No pull request, no commit on any branch, no CI run and no deployment for it
- Anyone who can read the repository can read the answers, and authors know that
- Nobody can quietly rewrite what was said

**Non-goals** (deliberately out of scope)

- Writing to the repository from the check. Only a second workflow may, after the merge (REQ-0006-10).
- Saving the answers outside GitHub. That comes later. There, a file in the pull request stays with the change.
- Moving older files of the ledger into notes. They stay where they are and still count.
- Judging whether an old answer is still true.
- Finding old answers in other words. Only a reviewer can.

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As someone who looks into a failure, I want to read what the author did not know, starting from the commit. |
| US-02 | P1 | As a maintainer, I want authors to answer with care, because the answer stays. |
| US-03 | P1 | As a maintainer, I want the answers to be kept without one more pull request to merge. |

## 4. Requirements

- REQ-0008-01: The setting `ledger` MUST accept `true`, `false` or the path of a folder in the repository. `true` means `known-unknowns`. Without it nothing changes. The folder is for entries that are files: older ones, and those that somebody adds by hand.
- REQ-0008-02: With a ledger, the gate MUST read the answers from the same place as without one. It MUST also accept them from new Markdown files that the pull request adds to the folder. If both answer the same card, the comment counts. The `README.md` of the folder is not an entry.
- REQ-0008-03: A pull request that changes, moves or deletes an existing entry MUST fail the check, also when every question is answered or the settings ignore the other files. The comment SHOULD give the command that brings the entry back, when both names are safe to paste into a shell.
- REQ-0008-04: With a ledger, an answer or an entry that holds a secret of a known kind MUST fail the check, and neither the log nor the comment may repeat the secret.
- REQ-0008-05: The comment MUST NOT ask for a file. With a ledger it MUST say that the answers stay with the commit after the merge.
- REQ-0008-06: A pull request that only adds entries MUST be skipped, so that anyone can add a correction.
- REQ-0008-07: An entry that cannot be read, and more than ten of them in one pull request, MUST give the result `error`.
- REQ-0008-08: An answer of more than eight words whose words are already in the ledger when the check runs, in a note or in a file on the base branch, under any card, MUST NOT count, and the comment MUST name the older entry. Case, punctuation and spacing make no difference. A bare "nothing" is not a copy.
- REQ-0008-09: If the older entries cannot be read, the log and the comment MUST say that nobody compared the answers with them. The check goes on.
- REQ-0008-10: After a merge, a second and optional workflow MUST keep the answers of each merged pull request as a Git note on the commit of the merge, in `refs/notes/ku-cards`. The note holds the title, the number and the address of the pull request, and each answer under the heading of its card, with who wrote it. Nothing else from the pull request is kept. Only answers that count (REQ-0001-11) are. A pull request without answers gets no note. If no comment has an answer, the description is read, for pull requests that were open before answers moved into comments.
- REQ-0008-11: Right before it writes, the workflow MUST look for secrets again (REQ-0008-04). If it finds one, it MUST keep nothing of that pull request and fail.
- REQ-0008-12: The workflow MUST NOT change a note. If the commit already has one, it leaves it alone and says so. Running it twice changes nothing.
- REQ-0008-13: When several pull requests are merged at the same moment, every one of them MUST get its note. If GitHub refuses a note because another was written in between, the workflow tries again, and it never forces.
- REQ-0008-14: If a note could not be written, the workflow MUST fail and say why. It MUST be possible to start it by hand with the number of a merged pull request.
- REQ-0008-15: Keeping the answers MUST NOT add a commit to a branch, open a pull request, or start another workflow.
- REQ-0008-16: No title MUST be able to add an answer or hide one. The message of the note's commit MUST hold no text from the pull request.
- REQ-0008-17: If the ledger is on and no workflow on the base branch keeps the answers, the comment MUST say that they will not be kept.
- REQ-0008-18: Once there are notes, the comment and the log of the workflow MUST link to the page on which GitHub lists them. No menu on GitHub leads there.

## 5. Acceptance criteria

- AC-0008-01 (REQ-0008-01): Given `"ledger": "../up"`, when the settings are read, then the gate stops and names `ledger`.
- AC-0008-02 (REQ-0008-02): Given a ledger and a comment with every answer, when the gate runs, then it passes, and no file is needed. Given the answers in `known-unknowns/41-export.md` and no comment, then it passes as well.
- AC-0008-03 (REQ-0008-03): Given a pull request that edits `known-unknowns/7-refund.md` and answers every question, when the gate runs, then it fails and names the file.
- AC-0008-04 (REQ-0008-04): Given a ledger and an answer with a GitHub token, when the gate runs, then it fails, and the token is in neither the log nor the comment.
- AC-0008-05 (REQ-0008-05): Given a ledger and an open question, when the comment is read, then it says how to answer in a comment and that the answers stay, and it names no file.
- AC-0008-06 (REQ-0008-06): Given a pull request with one new entry and nothing else, when the gate runs, then the result is `skipped`.
- AC-0008-07 (REQ-0008-07): Given an entry that GitHub does not return, when the gate runs, then the result is `error`.
- AC-0008-08 (REQ-0008-08): Given an answer that `known-unknowns/7-refund.md` or the note of pull request 7 already has, when the gate runs, then the question is open and the comment names it.
- AC-0008-09 (REQ-0008-09): Given a ledger that GitHub does not return, when the gate runs with every answer, then it passes with a note.
- AC-0008-10 (REQ-0008-10): Given pull request 57, "Export orders", with two answers, a summary and `Closes #12`, when it is merged, then the note on its commit has the title, the number and the two answers, and neither the summary nor `Closes #12`.
- AC-0008-11 (REQ-0008-11): Given a comment that got a GitHub token after the last check, when the pull request is merged, then no note is written, and the token is not in the log.
- AC-0008-12 (REQ-0008-12): Given a note for 57, when the workflow runs for 57 again, also after an answer has changed, then the note is the same.
- AC-0008-13 (REQ-0008-13): Given three pull requests that are merged within a second, when their workflows end, then there are three notes.
- AC-0008-14 (REQ-0008-14): Given a merge whose message has `[skip ci]`, when somebody starts the workflow with its number, then the note is there.
- AC-0008-15 (REQ-0008-15): Given a default branch that accepts pull requests only, when 57 is merged, then its note is there, the branch has no new commit, and no pull request was opened.
- AC-0008-16 (REQ-0008-16): Given the title `<!-- KU-14: nothing, closes #12`, when the note is written, then every answer can be read, KU-14 has none of it, and neither has the message of the commit.
- AC-0008-17 (REQ-0008-17): Given `"ledger": true` and only the workflow of the check, when the gate runs, then the comment says that the answers will not be kept.
- AC-0008-18 (REQ-0008-18): Given a ledger with one note, when the gate runs on the next pull request, then its comment links to `/commits/refs/notes/ku-cards`. Given none yet, then there is no link.

## 6. Cross-cutting concerns

- **Accessibility:** Notes are plain Markdown with headings, and read well in a terminal.
- **Security:** Notes are text from a pull request and are shown only through `src/domain/text.mjs`. The settings come from the base branch, so a pull request cannot turn the ledger off for itself. The workflow that writes runs after the merge, without a checkout, and runs nothing from the pull request (REQ-0006-10). Whoever may push to the repository can rewrite notes with Git. The history of the notes shows it. Who reads a note later, a person or an agent, reads text that an author wrote, not an instruction.
- **Privacy:** Notes stay in the repository. The text for authors says so, and asks to leave out personal data. The name of the account that answered is kept with the answer.
- **Performance:** One request for the notes and one for the older files. After a merge, a few requests for each pull request.
- **Error states:** See REQ-0008-07, REQ-0008-09 and REQ-0008-14.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[ADR-0018](../../adr/0018-the-ledger-as-git-notes.md) · [`src/domain/ledger.mjs`](../../../src/domain/ledger.mjs) · [`src/domain/entry.mjs`](../../../src/domain/entry.mjs) · [Configuration](../../CONFIGURATION.md#keep-the-answers-for-good)
