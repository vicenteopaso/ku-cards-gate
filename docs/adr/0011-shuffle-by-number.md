# ADR-0011: Shuffle by the number of the pull request

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2026-12-26                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0007, amends ADR-0010, ADR-0006   |

## Context and problem statement

[ADR-0010](./0010-a-large-deck-a-light-gate.md) turned down rotating questions for two reasons: the author cannot see why a question is asked, and the same change may get another result. In use, the opposite problem showed: three fixed questions wear out, and in some projects two of them have no answer worth reading. The owner asked for a shuffle.

## Decision drivers

- A question that gets "n/a" is a wasted chance.
- The same pull request always gets the same result ([ADR-0006](./0006-fixed-rules-no-ai.md)).
- Nobody can try again until the questions are easy.
- Teams that use the gate today see no change.

## Considered options

1. **Draw by the number of the pull request, and replace a question that has nothing to say once**
2. Draw by chance on each run
3. Draw by the name of the branch, so that the questions are known before the pull request is open
4. Let the settings list the standing cards, without a draw

## Decision

**Chosen option:** 1, behind the setting `shuffle`. One card stays fixed, KU-14 unless a team names another. Two are drawn from the cards about the author's own work. The comment says that a card was drawn, or which card it replaces, which answers the first objection. The number of the pull request answers the second.

### Consequences

**Positive**

- With 12 cards in the pile, each comes up once in six pull requests.
- "Nothing" is no longer the quickest way out: it leads to one more question.

**Negative**

- The drawn cards are known only when the pull request is open. The first check fails until they are answered, and a replacement costs another round. That is fine for an agent that follows its pull request and slower for people, which is why the setting is off by default.
- A pull request may be asked up to six questions besides those that its diff triggers.
- When the settings turn a card off, open pull requests may get other questions.

## Validation

`test/unit/shuffle.test.mjs`.

## Pros and cons of the options

### 1. By number, one replacement

- Good: repeatable, and fair over time. Bad: not known in advance.

### 2. By chance

- Good: simple. Bad: a new run gives new questions, and an answer from this morning may no longer count.

### 3. By branch name

- Good: known in advance to a tool that computes it. Bad: whoever picks the name picks the questions.

### 4. A list of standing cards

- Good: known in advance. Bad: they wear out just the same. `cards` can already do it.
