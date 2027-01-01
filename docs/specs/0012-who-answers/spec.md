# SPEC-0012: Say who has to answer

| Field      | Value |
| ---------- | ----- |
| Status     | implemented |
| Tier       | 2 |
| Owner      | @vicenteopaso |
| Created    | 2027-01-02 |
| Related    | ADR-0017, SPEC-0001, SPEC-0003, SPEC-0004, SPEC-0005 |

## 1. Problem

An agent can answer every question about its own change. Sometimes that is what a team wants, and sometimes it is what it wants to prevent: nobody has thought about the change, and the check is green. The gate shows an answer without a word on who wrote it, and the owner of a repository has no say in the matter.

## 2. Goals and non-goals

**Goals**

- The owner decides, for all cards or for one: a person has to answer, an agent has to, or either may
- Everyone sees who gave an answer
- An agent can prepare an answer for a person, and that does not pass for one

**Non-goals** (deliberately out of scope)

- Proof. An agent that uses the account of a person and does not sign its text looks like that person. No check on GitHub can tell (CONSTITUTION-21).
- Naming certain people or teams. Branch rules and code owners do that.
- Different rules for different authors

## 3. User stories

| ID    | Priority | Story |
| ----- | -------- | ----- |
| US-01 | P1 | As a maintainer, I want a person to say who can do something new after this change, whatever the agent thinks. |
| US-02 | P1 | As a maintainer of a repository where agents do the work, I want the agent to answer, because it knows what it did not check. |
| US-03 | P1 | As a reviewer, I want to see whether a person or an agent wrote this. |
| US-04 | P2 | As an agent, I want to leave a draft for the person who has to answer. |

## 4. Requirements

- REQ-0012-01: The setting `answeredBy` MUST accept `"human"`, `"ai"` or `"either"` for every card, or an object with one of these for single cards and `default` for the others. Without it, either may answer.
- REQ-0012-02: A card that does not exist, and a word that is none of the three, MUST be a mistake in the settings (REQ-0005-07).
- REQ-0012-03: An answer MUST close a card only if whoever has to answer wrote it. Any other answer stays visible as a draft, and the card stays open. Where either may answer, nobody has to say who they are. A later draft MUST NOT take the place of an answer that counts.
- REQ-0012-04: A line `Answered-by:` below an answer MUST say who wrote it: `human`, or the name of the agent. The last such line in a comment also counts for the answers in it that have none. The line that tools add with a robot emoji MUST count as the signature of an agent.
- REQ-0012-05: What a bot or an app posts MUST count as written by an agent, whatever the text says.
- REQ-0012-06: The comment and the check MUST say who has to answer and what is missing, and the comment MUST offer each of them a text to copy with the right signature.

## 5. Acceptance criteria

- AC-0012-01 (REQ-0012-01): Given `{ "default": "ai", "KU-05": "human" }`, when the settings are read, then a person has to answer KU-05 and an agent everything else.
- AC-0012-02 (REQ-0012-02): Given `"answeredBy": "robot"`, when the settings are read, then the gate stops and names the three words.
- AC-0012-03 (REQ-0012-03): Given KU-05 for a person and an answer signed `Answered-by: Claude`, when the gate runs, then KU-05 is open and shows the answer as a draft. When a person has answered too, then it is closed, also if the agent writes once more.
- AC-0012-04 (REQ-0012-04): Given a comment with two answers that ends with `Answered-by: Claude`, when the gate runs, then both are shown as by Claude.
- AC-0012-05 (REQ-0012-05): Given a comment by `my-agent[bot]` with `Answered-by: human`, when the gate runs, then an agent wrote it.
- AC-0012-06 (REQ-0012-06): Given one open card for a person and one for an agent, when the comment is read, then it has two texts to copy, and each ends with its signature.

## 6. Cross-cutting concerns

- **Accessibility:** Who wrote an answer is said in words, next to the number of the card.
- **Security:** The setting comes from the base branch, so a pull request cannot change it for itself. The name of an agent is text from a stranger and goes through `src/domain/text.mjs`. What an account proves and what it does not is in [Detection](../../DETECTION.md#who-wrote-an-answer).
- **Privacy:** The comment shows the account that gave an answer. It stands next to the same comment already. With a ledger, the account stays in the note.
- **Performance:** One more request for each account that is neither the author nor a bot.
- **Error states:** If GitHub does not say whether an account may write, the result is "Not checked".
- **i18n / localization:** N/A: English only, see the [Constitution](../../CONSTITUTION.md#optional-invariants).
- **SEO:** N/A: no public pages.

## 7. Open questions

None.

## 8. References

[ADR-0017](../../adr/0017-who-has-to-answer.md) · [`src/domain/byline.mjs`](../../../src/domain/byline.mjs) · [Configuration](../../CONFIGURATION.md#who-has-to-answer)
