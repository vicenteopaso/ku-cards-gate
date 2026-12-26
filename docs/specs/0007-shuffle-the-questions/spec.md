# SPEC-0007: Shuffle the questions

| Field      | Value |
| ---------- | ----- |
| Status     | draft: built and tested, waiting for the owner's review |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-26 |
| Related    | ADR-0011, ADR-0010, SPEC-0003, SPEC-0005 |

## 1. Problem

The same three questions come up on every pull request, and not every question suits every project. A question that gets "nothing" or "n/a" is a wasted chance to learn something, and it wastes the time of the person who answers.

## 2. Goals and non-goals

**Goals**

- Different questions from one pull request to the next
- Another question when one has nothing to say
- One question that a team wants on every pull request, of its own choice

**Non-goals** (deliberately out of scope)

- Guessing what kind of project this is. A team turns off the cards that never fit.
- Drawing cards that the diff triggers, or those for the reviewer and for releases. They have rules of their own.

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a maintainer, I want the questions to vary, so that people keep thinking about them. |
| US-02 | P1 | As a maintainer, I want another question when one does not fit. |
| US-03 | P2 | As a maintainer, I want to choose the question that is always asked. |

## 4. Requirements

- REQ-0007-01: Without the setting `shuffle`, or with `false`, the gate MUST ask the same cards as before (REQ-0003-01).
- REQ-0007-02: With `shuffle`, the gate MUST ask one fixed card and two drawn ones, in place of the three standing cards. The cards that the diff triggers are asked as before.
- REQ-0007-03: The fixed card MUST be KU-14, or the card that `shuffle.fixed` names. A name that is not in the deck, or a card that is turned off, MUST be an error (REQ-0005-07).
- REQ-0007-04: The number of the pull request alone MUST decide which cards are drawn. A card MUST NOT come back before all others in the pile have had their turn, as long as pull requests are numbered one after the other.
- REQ-0007-05: The pile holds the cards of the kinds `always` and `author`. The fixed card, those that are `off` and those that are `required` MUST NOT be drawn.
- REQ-0007-06: When the answer to the fixed or a drawn card is an accepted "nothing", or says that the question does not fit, the gate MUST deal one more card, once for each. An answer that the diff contradicts MUST stay open and bring up nothing.
- REQ-0007-07: The comment and the check MUST say that an open card was drawn, or which card it was dealt for. A question that did not fit MUST stay visible as such.

## 5. Acceptance criteria

- AC-0007-01 (REQ-0007-01): Given no settings, when pull requests 1, 2 and 3 are judged, then each is asked KU-14, KU-15 and KU-16.
- AC-0007-02 (REQ-0007-02): Given `"shuffle": true` and no findings, when a pull request is judged, then three cards are asked and KU-14 is one of them.
- AC-0007-03 (REQ-0007-03): Given `"shuffle": { "fixed": "KU-20" }`, when 20 pull requests are judged, then all are asked KU-20 and some are asked KU-14.
- AC-0007-04 (REQ-0007-04): Given 12 cards in the pile, when 6 pull requests in a row are judged, then each card is drawn once.
- AC-0007-05 (REQ-0007-05): Given `"KU-25": "off"`, when 20 pull requests are judged, then none is asked KU-25.
- AC-0007-06 (REQ-0007-06): Given "n/a" to all three cards, when they are judged, then three others are open. Given "n/a" to one of these, then it is open and no other card comes up.
- AC-0007-07 (REQ-0007-07): Given "n/a" to KU-14, when the comment is written, then it shows "Does not apply." under KU-14 and says that the new card was dealt because of KU-14.

## 6. Cross-cutting concerns

- **Accessibility:** N/A: the comment keeps its structure (REQ-0004-08).
- **Security:** The setting comes from the base branch (REQ-0005-08). The draw does not depend on anything the author writes, only the replacements do.
- **Privacy:** N/A: nothing is stored.
- **Performance:** One sort of the pile for each run.
- **Error states:** See REQ-0007-03.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[`src/domain/shuffle.mjs`](../../../src/domain/shuffle.mjs) · [Configuration](../../CONFIGURATION.md)
