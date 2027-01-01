# SPEC-0013: An answer brings the check up to date

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2027-01-02 |
| Related    | ADR-0016, SPEC-0001, SPEC-0004, SPEC-0006 |

## 1. Problem

The answers were in the description. An edit of the description is an event that every workflow with the type `edited` listens to, and a check that runs on a push needs a new commit. So an answer, which changes no code, could start the whole of CI. And the questions stood in two places, the description and the comment of the gate.

## 2. Goals and non-goals

**Goals**

- Answering starts one short job and nothing else
- The comment of the gate shows an answer a few seconds after it was written
- The check turns green by itself with the last answer

**Non-goals** (deliberately out of scope)

- A server or an app that listens to GitHub
- Buttons or forms in the comment. GitHub has none.
- The same outside GitHub, where the gate writes no comment

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As an author, I want to answer without waiting for the tests to run again. |
| US-02 | P1 | As a reviewer, I want to add an answer myself, without editing what somebody else wrote. |
| US-03 | P2 | As whoever pays for CI, I want an answer to cost one minute and not thirty. |

## 4. Requirements

- REQ-0013-01: When somebody writes, edits or deletes a comment with an answer, a second workflow MUST read all answers again and bring the comment of the gate up to date. It uses the same rules and settings as the check.
- REQ-0013-02: It MUST do nothing for an issue and for a pull request that is closed.
- REQ-0013-03: It MUST run the check again only when its verdict is no longer true: the jobs that failed when everything is answered now, and the whole workflow of the check when something is open again. Otherwise nothing runs again.
- REQ-0013-04: If the check is running, it MUST wait for it first. A run that waits for an approval MUST be left alone.
- REQ-0013-05: If the check cannot be brought up to date, this workflow MUST fail and say why. An open question is no failure here.
- REQ-0013-06: Only this action MAY start a run again. The check and the action that keeps the answers MUST NOT load the code for it.

## 5. Acceptance criteria

- AC-0013-01 (REQ-0013-01): Given a failed check with one open card, when its author answers in a comment, then the comment of the gate shows the answer.
- AC-0013-02 (REQ-0013-02): Given a comment "KU-14" on an issue, when the workflow runs, then it changes nothing.
- AC-0013-03 (REQ-0013-03): Given a failed check, when the last answer arrives, then GitHub runs its failed jobs again and nothing else. Given two open cards, when one is answered, then nothing runs again. Given a check that passed, when the answer is deleted, then it runs again and fails.
- AC-0013-04 (REQ-0013-04): Given a push and an answer a second later, when both workflows end, then the verdict of the check includes the answer.
- AC-0013-05 (REQ-0013-05): Given a workflow file with another name than `ku-cards.yml`, when somebody answers, then the run fails and says which input to set.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: the comment is covered by SPEC-0004.
- **Security:** The workflow runs on `issue_comment`, from the default branch and with a token that can write, also for a comment by a stranger. So it has no checkout, runs nothing from the pull request, puts no text from a comment into a shell, and may not write to the repository. Who may answer is in REQ-0001-11.
- **Privacy:** N/A: nothing new is read or stored.
- **Performance:** One job of about ten seconds for each comment with a card number in it, and one more for the check when its verdict changes. Other comments start a job that is skipped and costs nothing.
- **Error states:** See REQ-0013-05. GitHub runs nothing again that is older than 30 days. The message of GitHub is in the log then.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[ADR-0016](../../adr/0016-answers-in-one-comment.md) · [`src/app/answer.mjs`](../../../src/app/answer.mjs) · [`templates/.github/workflows/ku-cards-answers.yml`](../../../templates/.github/workflows/ku-cards-answers.yml)
