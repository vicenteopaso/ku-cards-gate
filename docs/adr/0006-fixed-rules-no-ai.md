# ADR-0006: Fixed rules, no AI calls

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2026-12-24                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Architecture, privacy                  |
| **Related**    | SPEC-0002, SPEC-0003, CONSTITUTION-20, CONSTITUTION-21 |

## Context and problem statement

Someone has to decide whether an answer is good enough. A model could judge whether it makes sense. It would also need a key, cost money, send code to another company, and give a different result on another day. And it would be one model vouching for another.

## Decision drivers

- A check that blocks a merge has to be predictable and explainable.
- Teams can adopt it without asking anyone for a key or a contract.
- Private code stays where it is.

## Considered options

1. **Fixed rules**
2. A model judges the answers
3. Fixed rules, with a model as an option

## Decision

**Chosen option:** 1. The same pull request always gets the same result. That includes the question suggested to the reviewer, which depends on the files and the number of the pull request.

### Consequences

**Positive**

- Free, fast, private and predictable.

**Negative**

- It cannot tell a true answer from a false one. The README and every comment say so.
- Rules miss things. [Detection](../DETECTION.md) says what.

## Validation

- Reports of false alarms and of missed cases, compared with the lists in [Detection](../DETECTION.md).

## Pros and cons of the options

### 1. Fixed rules

- Good: predictable. Bad: blind to meaning.

### 2. A model

- Good: could spot an empty answer in nice words. Bad: key, cost, privacy, different results.

### 3. Both

- Good: choice. Bad: two products to maintain, and the weaker promise wins.
