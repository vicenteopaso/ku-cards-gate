# SPEC-0011: Follow up on an answer that calls for action

| Field      | Value |
| ---------- | ----- |
| Status     | approved, with [ADR-0015](../../adr/0015-follow-up-when-an-answer-calls-for-it.md). There is no code yet |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-31 |
| Related    | ADR-0015, SPEC-0001, SPEC-0003, SPEC-0004, SPEC-0005, SPEC-0008 |

## 1. Problem

An answer can call for a change, a fix or an improvement. The gate shows it and passes. After the merge nobody has to do anything about it, and nobody has said that this is fine.

## 2. Goals and non-goals

**Goals**

- An answer that calls for action is brought to the attention of the developer or the agent, before the merge
- They can fix it in the pull request, log it as an issue, or explain why it can stay
- A team can make the check wait for that
- All other answers need nothing more than today

**Non-goals** (deliberately out of scope)

- Stopping a merge on its own. That takes a setting.
- Understanding an answer. The gate looks for words, and misses some.
- Creating issues, or looking whether one exists. The check has no permission for that, and trackers differ.
- Following up after the merge.

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a maintainer, I want an answer that calls for action to be dealt with, so that it is not forgotten with the merge. |
| US-02 | P1 | As an agent, I want the check to tell me which answer needs action, and what I can do about it. |
| US-03 | P1 | As an author, I want to write nothing more when there is nothing to do. |
| US-04 | P2 | As an agent, I want to say that a decision is not mine to make, so that a person makes it. |
| US-05 | P2 | As a maintainer, I want to choose whether such an answer stops the merge. |

## 4. Requirements

- REQ-0011-01 (proposed): The gate MUST treat an answer as one that calls for action when its words say that something was not tried, is missing, or is left to do, or when it has the line `Follow-up: open`. The words are a fixed list in [Detection](../../DETECTION.md). Words inside code do not count.
- REQ-0011-02 (proposed): An answer that does not call for action MUST NOT need a follow-up.
- REQ-0011-03 (proposed): An answer that calls for action is dealt with when it has the number of an issue or a link to one, or a line that starts with `Follow-up:` and says what was done or why nothing is. One word such as `none` or `later` says too little, and a line that starts with `open` stays open until somebody has decided. The number of the pull request itself MUST NOT count.
- REQ-0011-04 (proposed): What is not dealt with MUST be the first thing in the comment after the headline, before the answers. The headline MUST say how many there are. For each such answer the comment MUST show the number of the card, the words that the gate found, and the three ways to deal with it: change it in this pull request, open an issue and link it, or say why it can stay.
- REQ-0011-05 (proposed): The setting `followUps` MUST accept `"show"` and `"block"`, and `"show"` is the default. With `"show"` the result MUST NOT change, and the check MUST print a warning for each such answer. With `"block"` the check MUST fail until each of them is dealt with, and MUST print an error for each. In `advise` mode it MUST NOT fail with either.
- REQ-0011-06 (proposed): An answer to a question that was not asked MUST be shown there too, and MUST NOT fail the check, whatever the setting says.
- REQ-0011-07 (proposed): The follow-up MUST NOT count as part of the answer when the gate judges the answer or compares it with the ledger. With a ledger, it is saved with the answer.
- REQ-0011-08 (proposed): The text for authors MUST ask them to read each answer again before the check does, and to fix, log or explain what it calls for. It MUST say that the gate finds only some of these answers, and that the comment has to be read also when the check passes.

## 5. Acceptance criteria

- AC-0011-01 (REQ-0011-01): Given "I have not tried a screen reader.", when it is read, then it calls for action. Given "The label says `not yet`.", then it does not.
- AC-0011-02 (REQ-0011-02): Given `"followUps": "block"` and "I kept the licence header." under KU-13, when the gate runs, then it passes, and the comment says nothing about a follow-up.
- AC-0011-03 (REQ-0011-03): Given "The PDF button does nothing yet.", when it is followed by `Follow-up: #58`, by `Follow-up: none, the button is hidden.` or by a link to an issue, then it is dealt with. When it is followed by `Follow-up: none` or `Follow-up: open, the owner decides.`, then it is not.
- AC-0011-04 (REQ-0011-04): Given that answer under KU-26 and no follow-up, when the comment is read, then KU-26 and "does nothing" come before the first answer, together with the three ways, and the headline says that one answer calls for action.
- AC-0011-05 (REQ-0011-05): Given the same with KU-26 `required` and no setting, when the gate runs, then it passes with a warning that names KU-26. With `"followUps": "block"` it fails with an error that names KU-26, and in `advise` mode it does not fail. Given `"followUps": true`, then the gate stops and names the two values.
- AC-0011-06 (REQ-0011-06): Given `"followUps": "block"` and the same answer to a card that was not asked, when all questions are answered, then the check passes, and the comment shows it at the top.
- AC-0011-07 (REQ-0011-07): Given a heading for KU-14 with nothing but `Follow-up: #58`, when it is judged, then KU-14 has an empty answer.
- AC-0011-08 (REQ-0011-08): Given the text for authors, when it is read, then it has the three ways and both sentences.

## 6. Cross-cutting concerns

- **Accessibility:** The part at the top has a heading, and says in words what is needed.
- **Security:** Answers are text from a pull request. They are shown only through `src/domain/text.mjs`, and the gate opens no link. The patterns are bounded (REQ-0001-08).
- **Privacy:** As for answers.
- **Performance:** No further request.
- **Error states:** See REQ-0011-05.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None. The owner decided on 2026-12-31: the comment shows such an answer and the check does not fail for it. A setting makes it fail, for teams that want the merge to wait (REQ-0011-05).

## 8. References

[ADR-0015](../../adr/0015-follow-up-when-an-answer-calls-for-it.md) · [`src/domain/judge.mjs`](../../../src/domain/judge.mjs) · [`src/ui/comment.mjs`](../../../src/ui/comment.mjs)
