# SPEC-0001: Find the answers in a description

| Field      | Value |
| ---------- | ----- |
| Status     | draft: built and tested, waiting for the owner's review |
| Tier       | 1 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-24 |
| Related    | ADR-0007 |

> Written after the first version of the code, to put its intent on record ([ADR-0004](../../adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Problem

Agents and people write pull request descriptions in many ways. If the gate only accepts one exact form, it blocks good answers over formatting, and people learn to hate it. If it accepts anything, a hidden comment counts as an answer that no reviewer ever sees.

## 2. Goals and non-goals

**Goals**

- Read the usual Markdown forms without instructions
- Count only what the reviewer can see
- Tell a real answer from a placeholder

**Non-goals** (deliberately out of scope)

- Judging whether an answer is true
- Reading answers from commits, comments or files
- Placeholder words in other languages than English

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As an agent, I want to write answers in plain Markdown so that people can read them too. |
| US-02 | P2 | As a reviewer, I want hidden text to be ignored so that I see everything the gate counted. |

## 4. Requirements

- REQ-0001-01: The gate MUST find an answer that starts with the number of its card in a heading, a bullet, bold text, a table row, or at the start of a line followed by a separator. Case, leading zeros and the character between prefix and number do not matter.
- REQ-0001-02: An answer MUST end at the next card, at a heading of the same or a higher level, or, for a bullet, where the list ends.
- REQ-0001-03: A card number inside a sentence or a code block MUST NOT start a new answer.
- REQ-0001-04: Text that GitHub does not show MUST NOT count: HTML comments, link definitions, invisible characters and tags without text.
- REQ-0001-05: The question or the title repeated after the number MUST NOT count as an answer.
- REQ-0001-06: A card that is answered twice MUST keep both answers.
- REQ-0001-07: The gate MUST tell apart: empty, placeholder, a copy of the card or its samples, a bare "nothing", a one-word reply, and text.
- REQ-0001-08: Reading a description MUST stay quick, whatever it contains.

## 5. Acceptance criteria

- AC-0001-01 (REQ-0001-01): Given `- **KU-14:** I assumed UTF-8.`, `ku 14: I assumed UTF-8.` or a heading `### KU-14` with the text below, when the description is read, then the answer to KU-14 is "I assumed UTF-8."
- AC-0001-02 (REQ-0001-02): Given a bullet for KU-16 followed by an empty line and "Thanks for reading!", when the description is read, then the answer to KU-16 does not contain the thanks.
- AC-0001-03 (REQ-0001-03): Given an answer to KU-14 with the line "KU-03 says more about it.", when the description is read, then KU-03 has no answer.
- AC-0001-04 (REQ-0001-04): Given a heading for KU-14 with only `<!-- I assumed UTF-8. -->` below it, when the description is read, then KU-14 has an empty answer.
- AC-0001-05 (REQ-0001-05): Given `### KU-14 What did you assume and never check?` with nothing below it, when the description is read, then KU-14 has an empty answer.
- AC-0001-06 (REQ-0001-06): Given two headings for KU-14, when the description is read, then the answer holds both texts.
- AC-0001-07 (REQ-0001-07): Given "TODO", "N/A" or "...", when it is classified, then it is a placeholder; given "Not that I know of.", then it is a bare "nothing".
- AC-0001-08 (REQ-0001-08): Given a description of 100,000 characters made of repeated markers, when it is read, then it takes less than 1.5 seconds.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: no output of its own.
- **Security:** The description is untrusted. It is parsed as text and never executed. Patterns are bounded, see REQ-0001-08.
- **Privacy:** Answers are read, shown in the comment of the same pull request, and not stored, unless the settings ask for a [ledger](../0008-keep-a-ledger/spec.md).
- **Performance:** See REQ-0001-08.
- **Error states:** A description that is missing or empty has no answers. That is not an error.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[Detection](../../DETECTION.md) · [`src/domain/answers.mjs`](../../../src/domain/answers.mjs)
