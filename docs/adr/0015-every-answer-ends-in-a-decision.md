# ADR-0015: Every answer ends in a decision

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Proposed                               |
| **Date**       | 2026-12-31                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0011, SPEC-0003, SPEC-0004, SPEC-0008, ADR-0006, ADR-0007, ADR-0014 |

## Context and problem statement

A good answer often uncovers something: a case nobody tried, a gap, a step that is left to do. Today the gate counts the answer, shows it, and is done. What was found can be merged and forgotten, and nobody has to say what happens with it.

This repository shows it. Its ledger had 41 answers from ten entries on 2026-12-31. By a reading of all of them, 21 name something that was not tried, is missing, or is left to do. None links to an issue, and the repository has no issues. One of them, in [entry 9](../../known-unknowns/9-random-input-and-real-github.md), says that the job `test-github` has to be added to the required checks after the merge. It is still not there.

How does the gate make sure that somebody decides about each discovery, before the merge?

## Decision drivers

- Nothing that an answer uncovers is merged without a decision that others can see.
- The same pull request always gets the same result, without a model (ADR-0006).
- The gate cannot see whether an answer is true, and never says so (CONSTITUTION-21). The same goes for a decision.
- No new permission for the check.
- Any issue tracker, any agent, any person.
- Little to write. A rule that is a nuisance gets answers without thought.

## Considered options

1. **A decision with each answer, in one of five forms**
2. One question at the end: what did your answers uncover, and what happens with it?
3. The gate looks for words such as "not tested" and asks only then
4. A model reads the answers
5. The gate opens an issue for each answer

## Decision

**Chosen option:** 1. The gate cannot tell which answer holds a discovery. So it does not guess, and the author says it each time.

| The author writes | Meaning | What the gate checks |
| --- | --- | --- |
| `Decision: nothing to do. <why>` | The answer uncovers nothing | There is a reason |
| `Decision: fixed here, in <file>.` | It is part of this pull request now | The diff has that file |
| `Decision: later, <issue>.` | Somebody does it after the merge | There is a number or a link |
| `Decision: accepted. <why>` | It stays as it is, on purpose | There is a reason |
| `Decision: open. <who has to decide>` | The author cannot decide this | The question stays open, so the check fails in `block` mode |

- **An answer without a decision is still open**, like one that does not name what the diff contains (ADR-0007).
- **A bare "Nothing" needs none.** Where it is a fair answer, nothing was uncovered.
- **The comment starts with what needs a person:** first what is open, then what was accepted, then what comes later, with its link. Below that, the answers as before.
- **The ledger keeps the decision with the answer** (ADR-0014). Searching the folder for `Decision: accepted` lists every known risk.

An agent that finds something it may not decide writes `open` and says who decides. That person answers in the pull request, someone writes the decision into the description, and the check runs again.

### Consequences

**Positive**

- No answer passes in silence. Whoever merges sees every discovery, and what was decided.
- Fixed rules, no new permission, no request to a tracker.
- "Fixed here" is checked against the diff, as far as a file name goes.

**Negative**

- One more line for each answer, so three or more in every pull request.
- An author can write "nothing to do" under an answer that says otherwise. The gate cannot see that. The comment shows both together, and says that the gate cannot judge it.
- "Nothing" gets cheaper than an honest answer, because it needs no decision. With the shuffle on it deals another question, which takes some of that away.
- The gate does not look whether the issue exists, or whether anyone ever works on it.
- Pull requests that pass today would fail. So the rule starts as a setting (question 2 in the [spec](../specs/0011-decide-what-an-answer-uncovers/spec.md#7-open-questions)).

## Validation

- After ten pull requests here: how many decisions are "later" or "fixed here", and does each "later" have an issue that exists?
- If nearly all of them are "nothing to do", the rule is a formality, and option 2 is worth another look.

## Pros and cons of the options

### 1. A decision with each answer

- Good: nothing is left out, and the rule is easy to explain. Bad: a line also where there is nothing to decide.

### 2. One question at the end

- Good: the least to write. Bad: a single "nothing" covers five answers, and that is the silence this is about.

### 3. Words that point to a discovery

- Good: asks only when it seems to matter. Bad: "I did not try it" and "nobody has run this" need a list that never ends, authors learn which words to avoid, and it only works in English.

### 4. A model

- Good: could see a contradiction between answer and decision. Bad: refused in ADR-0006, for reasons that have not changed.

### 5. An issue for each answer

- Good: nothing gets lost. Bad: a tracker full of things that need no work, a permission to write issues, and only on GitHub.

## Follow-ups

- [ ] The owner answers the three questions in the [spec](../specs/0011-decide-what-an-answer-uncovers/spec.md#7-open-questions)
- [ ] On approval: this record to `Accepted`, and the index
- [ ] With the code: the schema, the templates, the examples and [Configuration](../CONFIGURATION.md)
