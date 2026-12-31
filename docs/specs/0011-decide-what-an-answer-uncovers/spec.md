# SPEC-0011: Decide what happens with what an answer uncovers

| Field      | Value |
| ---------- | ----- |
| Status     | draft: waits for approval, together with [ADR-0015](../../adr/0015-every-answer-ends-in-a-decision.md). There is no code yet |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2026-12-31 |
| Related    | ADR-0015, SPEC-0001, SPEC-0003, SPEC-0004, SPEC-0005, SPEC-0008 |

## 1. Problem

An answer can uncover a gap, a risk or work that is left to do. The gate shows it and passes. After the merge nobody has to do anything about it, and nobody has said that this is fine.

## 2. Goals and non-goals

**Goals**

- Each answer says what happens with what it uncovers: fixed here, done later, accepted, or nothing to do
- What nobody has decided yet is the first thing a reviewer sees
- Works with any issue tracker, and for agents and people alike

**Non-goals** (deliberately out of scope)

- Finding out whether an answer holds a discovery, or whether a decision is a good one. Only a reviewer can.
- Creating issues, or looking whether one exists. The check has no permission for that, and trackers differ.
- Following up after the merge.

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a maintainer, I want a decision about everything that an answer uncovers, so that nothing is forgotten with the merge. |
| US-02 | P1 | As an agent, I want to say that a decision is not mine to make, so that a person makes it. |
| US-03 | P2 | As a reviewer, I want to see open and accepted risks first. |
| US-04 | P2 | As someone who looks into a failure, I want to find out whether the risk was known, and who accepted it. |

## 4. Requirements

- REQ-0011-01 (proposed): The setting `decisions` MUST accept `true` or `false`. With `true`, every answer to a question that was asked MUST carry a decision, except a bare "nothing" that counts as an answer.
- REQ-0011-02 (proposed): A decision MUST start with the word `Decision` and a colon, followed by `nothing to do`, `fixed here`, `later`, `accepted` or `open`. It can stand on a line of its own or at the end of the answer. Case, bold text and bullets do not matter. An answer MAY have several.
- REQ-0011-03 (proposed): `nothing to do` and `accepted` MUST have a reason of more than one word. `fixed here` MUST name a file that the diff changes. `later` MUST have the number of an issue or a link, and not the number of the pull request itself.
- REQ-0011-04 (proposed): If a decision is missing, incomplete or `open`, the question MUST stay open. The message MUST say which of these it is, and what to write.
- REQ-0011-05 (proposed): The comment MUST show, before the answers, what is `open`, then what was `accepted`, then what comes `later`, each with the number of its card.
- REQ-0011-06 (proposed): The decision MUST NOT count as part of the answer when the gate judges the answer or compares it with the ledger. With a ledger, it is saved with the answer.
- REQ-0011-07 (proposed): An answer to a question that was not asked MUST NOT fail the check for a missing decision. The comment MUST say that it has none.
- REQ-0011-08 (proposed): With `false`, the result MUST NOT change. The comment MUST still show the decisions that are there, and say how many answers have none.
- REQ-0011-09 (proposed): The comment MUST say that the gate cannot see whether a decision fits its answer.

## 5. Acceptance criteria

- AC-0011-01 (REQ-0011-01): Given `"decisions": true` and the answers "Nothing" to KU-16 and "That Stripe treats both requests as one." to KU-14, when the gate runs, then only KU-14 is open, for want of a decision.
- AC-0011-02 (REQ-0011-02): Given `**decision:** Later, #58` on its own line, and the same at the end of a bullet, when they are read, then both are the decision `later` with issue 58.
- AC-0011-03 (REQ-0011-03): Given `Decision: fixed here, in src/pay.mjs.` and a diff without that file, when it is judged, then the question is open and the message names the file. Given `Decision: accepted.` alone, then the message asks for the reason.
- AC-0011-04 (REQ-0011-04): Given `Decision: open. The owner decides about the limit.`, when the gate runs in `block` mode, then it fails, and the comment shows that sentence. In `advise` mode it does not fail.
- AC-0011-05 (REQ-0011-05): Given five answers, one of them `accepted` and one `later, #58`, when the comment is read, then these two come before the first answer, the accepted one first, and `#58` is a link.
- AC-0011-06 (REQ-0011-06): Given a heading for KU-14 with nothing but `Decision: nothing to do. All is well.`, when it is judged, then KU-14 has an empty answer. Given two pull requests with the same decision and different answers, then neither is a copy.
- AC-0011-07 (REQ-0011-07): Given an answer to KU-27 without a decision, when all other questions are settled, then the check passes and the comment says that KU-27 has none.
- AC-0011-08 (REQ-0011-08): Given no setting and five answers, two of them with a decision, when the gate runs, then the result is the same as without them, and the comment says that three have none.
- AC-0011-09 (REQ-0011-09): Given any comment with a decision, when it is read, then it has that sentence.

## 6. Cross-cutting concerns

- **Accessibility:** The kind of a decision is a word, never only a colour or a symbol.
- **Security:** Decisions are text from a pull request. They are shown only through `src/domain/text.mjs`, and the gate opens no link.
- **Privacy:** As for answers. An accepted risk stays in the ledger, for everyone who can read the repository.
- **Performance:** No further request.
- **Error states:** See REQ-0011-04.
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

For the owner. Each has a recommendation.

1. **May the author accept a risk alone, also when the author is an agent?** Recommended: yes. The comment shows it first, and whoever merges decides. The gate cannot tell an agent from a person, and a rule that asks for a second person would stop every repository that has only one.
2. **When does a missing decision stop a merge?** Recommended: `decisions` is `false` for one release, and the comment counts the answers without a decision. From the release after that it is `true`. This repository turns it on at once.
3. **Who creates the issue for "later"?** Recommended: the author. The gate asks for the number and creates nothing, so it needs no further permission.

## 8. References

[ADR-0015](../../adr/0015-every-answer-ends-in-a-decision.md) · [`src/domain/judge.mjs`](../../../src/domain/judge.mjs) · [`src/ui/comment.mjs`](../../../src/ui/comment.mjs)
