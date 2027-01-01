# SPEC-0004: Show the answers to the reviewer

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 1 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-24 |
| Related    | ADR-0009, ADR-0016, SPEC-0012, SPEC-0013 |

> Written after the first version of the code, to put its intent on record ([ADR-0004](../../adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Problem

The point of the gate is not the red cross. It is that the reviewer reads what is not known about a change before reading the code. A long, noisy or repeated comment would not be read.

## 2. Goals and non-goals

**Goals**

- Put the answers in front of the reviewer
- Say what is missing and what to do about it
- One comment that stays current, and the only place on the page with the questions
- The cards themselves, so that a glance shows what is open

**Non-goals** (deliberately out of scope)

- Inline comments on lines
- Editing the description for the author

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a reviewer, I want one short comment with the known unknowns, so that I know where to look. |
| US-02 | P1 | As an author, I want to read exactly what to add. |
| US-03 | P2 | As someone who uses a screen reader or blocks images, I want the same information as everyone else. |

## 4. Requirements

- REQ-0004-01: There MUST be one comment for each pull request. Later runs replace its text, leave it alone when nothing changed, and never add a second one.
- REQ-0004-02: The comment MUST show the open cards first, with a text to copy and how to answer. Then the answers, those with content before a bare "nothing", and who gave each of them. Then one suggestion for the reviewer and, for a release, one for the people who ship it (REQ-0005-12).
- REQ-0004-03: For each open card the comment MUST say what is wrong and, for triggered cards, what the diff contains and where. Every card that is asked MUST be shown as its picture, up to twelve, unless the settings turn pictures off. Once a card is answered, its white part MUST be filled in.
- REQ-0004-04: The comment MUST say that the gate cannot see whether an answer is true.
- REQ-0004-05: A failing check MUST print one line for each open card, with the number and the reason.
- REQ-0004-06: If the token may not comment, the same text MUST go to the job summary, and the result MUST NOT change.
- REQ-0004-07: The comment MUST stay below what GitHub accepts. Long answers are cut and marked as cut.
- REQ-0004-08: The comment MUST meet WCAG 2.1 AA as far as the gate controls it: headings in order, a text for each picture, a name for each link, and nothing that is said by a picture or a colour alone.
- REQ-0004-09: Every comment, and the message of a gate that could not start, MUST say where to report a problem with the gate. It is a plain link, and the gate sends nothing there.
- REQ-0004-10: A comment that holds nothing but answers MUST be folded once the answers are on their cards. One with other text, or with an answer that has to be written again, stays as it is. If folding fails, the log says so and the result stays the same.

## 5. Acceptance criteria

- AC-0004-01 (REQ-0004-01): Given three runs with two different results, when they are done, then there is one comment and it was changed once.
- AC-0004-02 (REQ-0004-02): Given two answered and one open card, when the comment is written, then the open card comes first, with a text to copy, and the two answers after it.
- AC-0004-03 (REQ-0004-03): Given seven open cards, when the comment is written, then it shows seven pictures and seven explanations. Given 20, then it shows twelve pictures and 20 explanations.
- AC-0004-04 (REQ-0004-04): Given any result, when the comment is written, then it contains that sentence.
- AC-0004-05 (REQ-0004-05): Given an open KU-01, when the check fails, then the log says "KU-01 New dependency: The diff adds date-fns. There is no answer yet."
- AC-0004-06 (REQ-0004-06): Given a pull request from a fork, when an answer is missing, then the check fails and the job summary holds the full text.
- AC-0004-07 (REQ-0004-07): Given 60 long answers, when the comment is written, then it has fewer than 65,536 characters.
- AC-0004-08 (REQ-0004-08): Given the comment without its pictures, when it is read, then every question, reason and instruction is still there.
- AC-0004-09 (REQ-0004-09): Given a comment with answers, a comment that says "Not checked" and a gate that cannot start, when they are read, then each has the address of the issue forms.
- AC-0004-10 (REQ-0004-10): Given a comment with two answers and a comment that also thanks the reviewer, when the gate has shown them, then only the first is folded.

## 6. Cross-cutting concerns

- **Accessibility:** See REQ-0004-08. Colours, focus and contrast belong to GitHub.
- **Security:** Untrusted text is made safe, see SPEC-0006.
- **Privacy:** The comment repeats what other comments on the same pull request already show.
- **Performance:** See REQ-0004-07.
- **Error states:** If the comment cannot be posted, the log says so and the job summary has the text.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[Comment](../../components/pull-request-comment.md) · [`src/ui/comment.mjs`](../../../src/ui/comment.mjs)
