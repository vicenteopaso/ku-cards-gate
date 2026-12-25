# ADR-0007: An answer has to name what the diff contains

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Proposed                               |
| **Date**       | 2026-12-24                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0003, ADR-0006                    |

## Context and problem statement

"Is there some text?" is too weak: an agent writes "Added a small helper" and passes. "Is the text right?" needs a human. There is something useful in between.

## Decision drivers

- The message has to say exactly what is missing.
- Short true answers must pass.
- One risky item must not hide behind a harmless one.

## Considered options

1. **The answer names each thing the diff shows, up to five**
2. Checkboxes
3. A minimum length
4. Naming one thing is enough

## Decision

**Chosen option:** 1.

- Many names are accepted for one thing: for a migration the table, a column or the file.
- With more than five findings, naming five is enough.
- A bare "nothing" fails on a triggered card. On KU-14 and KU-16 it is a fair answer and passes, unless the diff itself plainly says otherwise.
- "n/a" fails everywhere: a card that does not apply is not asked.

### Consequences

**Positive**

- The check can say "The diff adds p-retry, and the answer does not name it."

**Negative**

- Short names are sometimes found by accident. That is accepted, because being strict would mean more false alarms.

## Validation

- Sample pull requests in [examples](../../examples/README.md) and the end-to-end tests.

## Pros and cons of the options

### 1. Name each, up to five

- Good: concrete. Bad: lists for large changes.

### 2. Checkboxes

- Good: quick. Bad: ticked without reading.

### 3. A minimum length

- Good: simple. Bad: punishes `date-fns`, a complete answer to "What did you add that someone else maintains?", and rewards padding.

### 4. Name one

- Good: lenient. Bad: hides the others.
