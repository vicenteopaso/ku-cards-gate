# SPEC-0003: Judge the answers next to the diff

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 1 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-24 |
| Related    | ADR-0006, ADR-0007, ADR-0010 |

> Written after the first version of the code, to put its intent on record ([ADR-0004](../../adr/0004-fit-the-template-to-a-github-action.md)).

## 1. Problem

Some text under a heading proves little. The gate has to say whether each question was really answered and whether the answer is about this change, and it has to say so the same way every time.

## 2. Goals and non-goals

**Goals**

- Ask the right cards for each pull request
- Fail for a reason that can be said in one sentence

**Non-goals** (deliberately out of scope)

- Truth. The gate cannot know it (CONSTITUTION-21)
- Style, length or grammar of answers

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a reviewer, I want an answer to name the dependency it is about, so that I do not have to look for what is missing. |
| US-02 | P2 | As an author, I want "Nothing" to be accepted where it is a fair answer. |

## 4. Requirements

- REQ-0003-01: Unless the settings ask for a shuffle ([SPEC-0007](../0007-shuffle-the-questions/spec.md)), the gate MUST ask the cards of kind `always` on every pull request, and a triggered card only when its trigger found something.
- REQ-0003-02: On a triggered card the answer MUST name each finding. With more than five findings, naming five is enough.
- REQ-0003-03: A bare "nothing" MUST fail on a card with findings and on KU-15. It MUST pass on KU-14 and KU-16, unless the diff contradicts it (REQ-0002-09).
- REQ-0003-04: Empty answers, placeholders, copies of the card and one-word replies MUST NOT count.
- REQ-0003-05: An answer to a card that was not asked MUST be shown to the reviewer all the same, MUST NOT be counted as asked, and MUST NOT fail the check. A card of kind `author` MUST NOT be missing unless the settings require it.
- REQ-0003-06: Exactly one card of kind `reviewer` MUST be suggested, and not one that is already answered. A card that suits the diff goes first, by the rules in [Detection](../../DETECTION.md#the-question-for-the-reviewer). When several fit, the number of the pull request decides. When none fits, it decides among the cards that no rule names.

## 5. Acceptance criteria

- AC-0003-01 (REQ-0003-01): Given a diff without findings, when it is judged, then only KU-14, KU-15 and KU-16 are asked.
- AC-0003-02 (REQ-0003-02): Given a diff that adds `date-fns` and the answer "Added a small helper", when it is judged, then KU-01 is open and the message names `date-fns`.
- AC-0003-03 (REQ-0003-03): Given the answers "Nothing" to KU-14, KU-15 and KU-16 and a harmless diff, when they are judged, then only KU-15 is open.
- AC-0003-04 (REQ-0003-04): Given the answer "n/a" to KU-16, when it is judged, then KU-16 is open.
- AC-0003-05 (REQ-0003-05): Given an answer to KU-27, when it is judged, then it appears among the answers.
- AC-0003-06 (REQ-0003-06): Given pull request 1 without files, when it is judged twice, then both times KU-28 is suggested. Given code without a test, then KU-38 is.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: no output of its own.
- **Security:** No answer is trusted. Names are compared as text.
- **Privacy:** N/A: nothing is stored.
- **Performance:** Linear in the size of the answers and findings.
- **Error states:** Every status has its own message, see SPEC-0004.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[`src/domain/judge.mjs`](../../../src/domain/judge.mjs) · [examples](../../../examples/README.md)
