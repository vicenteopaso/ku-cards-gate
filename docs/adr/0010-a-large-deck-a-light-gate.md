# ADR-0010: A large deck, a light gate

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2026-12-25                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0002, SPEC-0003, SPEC-0005, ADR-0006, amended by ADR-0011 |

## Context and problem statement

KU Cards grew from 12 cards to 52, so that there is a good question for most situations. A pull request that has to answer many of them gets hurried answers. The gate needs a rule for which cards it asks, and it must not become heavier each time the deck grows.

## Decision drivers

- Few questions, each with a reason the author can see.
- No false alarms for the sake of using more cards.
- Teams can ask for more.

## Considered options

1. **The kind of a card decides, and only what the diff shows adds questions**
2. Ask everything that might apply
3. Rotate: a few random cards for each pull request

## Decision

**Chosen option:** 1. `cards.json` gives each card a kind, and the gate has one rule for each kind.

| Kind | Rule |
| --- | --- |
| `always` | Three cards, on every pull request |
| `triggered` | Only when a detector finds something, and the answer has to name it |
| `author` | Optional. Shown when answered, never missing |
| `reviewer` | One is suggested. A few plain rules pick one that suits the diff, otherwise the number of the pull request does |
| `release` | Silent until the settings say what a release is. Then one is suggested, or the chosen ones are required |

A detector sees what the ones before it found, so nobody answers two cards about one line.

### Consequences

**Positive**

- The deck can grow without a heavier gate. A pull request without findings still has three questions.

**Negative**

- Most cards are easy to overlook in the gate. Their home is the deck.
- Thirteen detectors are more code to keep right than six. The new ones had more false alarms at first, and [Detection](../DETECTION.md) says what is left.

## Validation

- A unit test fails if the number of `always` cards changes.
- The detectors were tried on real commits: [How it was tried](../DETECTION.md#how-it-was-tried).

## Pros and cons of the options

### 1. The kind decides

- Good: predictable. Bad: new kinds need a decision.

### 2. Ask everything that might apply

- Good: thorough on paper. Bad: answers become a ritual, which is the problem the cards are meant to solve.

### 3. Rotate

- Good: variety. Bad: the author cannot see why a question is asked, and the same change may get another result.
