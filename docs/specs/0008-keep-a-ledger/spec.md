# SPEC-0008: Keep the answers in a ledger

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | ADR-0012, SPEC-0001, SPEC-0004, SPEC-0005 |

## 1. Problem

The answers say what nobody checked when a change was made. That is most useful months later, when something breaks. By then they sit in the description of a closed pull request, outside the repository, where nobody looks. And an answer that is soon out of sight is easily written without care.

## 2. Goals and non-goals

**Goals**

- Every answer stays in the repository, on the default branch, next to the change it is about
- Anyone who can read the repository can read the answers, and authors know that
- Nobody can quietly rewrite what was said

**Non-goals** (deliberately out of scope)

- Writing to the repository. The gate only reads (REQ-0006-10).
- An index file. Every pull request would change it, and they would conflict. Searching the folder does the same.
- Judging whether an old answer is still true.
- Finding old answers in other words. Only a reviewer can.

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As someone who looks into a failure, I want to read what the author did not know. |
| US-02 | P1 | As a maintainer, I want authors to answer with care, because the answer stays. |
| US-03 | P2 | As a maintainer, I want a protected default branch to stay protected. |

## 4. Requirements

- REQ-0008-01: The setting `ledger` MUST accept `true`, `false` or the path of a folder in the repository. `true` means `known-unknowns`. Without it nothing changes.
- REQ-0008-02: With a ledger, the gate MUST read the answers from the new Markdown files that the pull request adds to the folder, whatever their names. The `README.md` of the folder is not an entry.
- REQ-0008-03: A pull request that changes, moves or deletes an existing entry MUST fail the check, also when every question is answered or the settings ignore the other files. The comment SHOULD give the command that brings the entry back, when both names are safe to paste into a shell.
- REQ-0008-04: An entry that holds a secret of a known kind MUST fail the check, and neither the log nor the comment may repeat the secret.
- REQ-0008-05: With a ledger, the description MUST NOT count as an answer. The comment MUST name the file to write in, and say that it stays in the repository.
- REQ-0008-06: A pull request that only adds entries MUST be skipped, so that anyone can add a correction.
- REQ-0008-07: An entry that cannot be read, and more than ten of them in one pull request, MUST give the result `error`.
- REQ-0008-08: An answer of more than eight words whose words are already in the ledger of the base branch when the check runs, under any card, MUST NOT count, and the comment MUST name the older entry. Case, punctuation and spacing make no difference. A bare "nothing" is not a copy.
- REQ-0008-09: If the older entries cannot be read, the log and the comment MUST say that nobody compared the answers with them. The check goes on.

## 5. Acceptance criteria

- AC-0008-01 (REQ-0008-01): Given `"ledger": "../up"`, when the settings are read, then the gate stops and names `ledger`.
- AC-0008-02 (REQ-0008-02): Given `known-unknowns/41-export.md` with every answer and an empty description, when the gate runs, then it passes.
- AC-0008-03 (REQ-0008-03): Given a pull request that edits `known-unknowns/7-refund.md` and answers every question, when the gate runs, then it fails and names the file.
- AC-0008-04 (REQ-0008-04): Given an entry with a GitHub token, when the gate runs, then it fails, and the token is in neither the log nor the comment.
- AC-0008-05 (REQ-0008-05): Given all answers in the description and no entry, when the gate runs, then every question is open and the comment suggests a file name.
- AC-0008-06 (REQ-0008-06): Given a pull request with one new entry and nothing else, when the gate runs, then the result is `skipped`.
- AC-0008-07 (REQ-0008-07): Given an entry that GitHub does not return, when the gate runs, then the result is `error`.
- AC-0008-08 (REQ-0008-08): Given an answer that `known-unknowns/7-refund.md` already has, when the gate runs, then the question is open and the comment names that file.
- AC-0008-09 (REQ-0008-09): Given a ledger that GitHub does not return, when the gate runs with every answer, then it passes with a note.

## 6. Cross-cutting concerns

- **Accessibility:** Entries are plain Markdown with headings.
- **Security:** Entries are text from a pull request and are shown only through `src/domain/text.mjs`. The settings come from the base branch, so a pull request cannot turn the ledger off for itself.
- **Privacy:** Entries stay in the history of the repository. The text for authors says so, and asks to leave out personal data.
- **Performance:** One request for each new entry, ten at most, and one for all the older ones.
- **Error states:** See REQ-0008-07 and REQ-0008-09.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[`src/domain/ledger.mjs`](../../../src/domain/ledger.mjs) · [Configuration](../../CONFIGURATION.md)
