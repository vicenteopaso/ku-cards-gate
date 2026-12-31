# ADR-0015: Follow up when an answer calls for it

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2026-12-31                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0011, SPEC-0003, SPEC-0004, SPEC-0008, ADR-0006, ADR-0014 |

## Context and problem statement

Some answers call for a change, a fix or an improvement. Today the gate counts such an answer, shows it, and is done. What it uncovered can be merged and forgotten.

This repository shows it. Its ledger had 41 answers in ten entries on 2026-12-31. By a reading of all of them, 21 name something that was not tried, is missing, or is left to do. None links to an issue, and the repository has no issues. One of them, in [entry 9](../../known-unknowns/9-random-input-and-real-github.md), says that the job `test-github` has to be added to the required checks after the merge. It is still not there.

How does the gate bring such an answer to the attention of the developer or the agent, so that somebody deals with it?

## Decision drivers

- An answer that calls for action gets attention before the merge. All other answers need nothing more.
- It informs. It stops a merge only where a team has asked for that.
- An agent easily misses a remark next to a check that passes.
- The same pull request always gets the same result, without a model (ADR-0006).
- No new permission for the check, and any issue tracker.

## Considered options

1. **The author looks first, and the gate looks for words that point to something**
2. Every answer ends in a decision
3. Only the instructions ask for it
4. A model reads the answers
5. The gate opens the issues

## Decision

**Chosen option:** 1. Two looks, because each misses what the other sees.

**The author looks first.** The instructions ask the author, an agent or a person, to read each answer again before the check does: does it call for a change? Then make it in this pull request, open an issue, or say why it can stay. One line under the answer says which:

```text
Follow-up: fixed in src/pay.mjs.
Follow-up: #58
Follow-up: none, the endpoint is internal and has two users.
Follow-up: open, the owner has to choose the limit.
```

**The gate looks second.** Fixed words such as "I did not test", "nobody would notice", "not yet" or "has to be" point to an answer that calls for something. If it has no follow-up and no link to an issue, the gate brings it up:

- **At the top of the comment**, before the answers, with the words that it found and the three ways to deal with it.
- **In the headline**, with the number of such answers, so that "All 3 questions are answered" is not the whole message.
- **As a warning of the check**, which GitHub shows next to the result, also when it passes.

**The check does not fail for it.** A team that wants it to can say so in the settings:

```json
{ "followUps": "block" }
```

Then the check fails until each of these answers is dealt with. Where that check is required, the merge waits. Without the setting, or with `"show"`, nothing changes in the result. `mode: advise` never fails, whatever the setting says.

`Follow-up: open` is for what the author may not decide. It stays at the top until somebody has decided.

**An answer that calls for nothing needs nothing.** No line, no form, no word more than today.

The ledger keeps the follow-up with the answer (ADR-0014).

### Consequences

**Positive**

- What an answer uncovers is in front of everyone before the merge, together with what can be done about it.
- No check that passes today fails tomorrow. A team chooses to be strict.
- Nothing more to write where nothing was uncovered.
- Fixed rules, no new permission, no request to a tracker.

**Negative**

- Without the setting, an author can still merge and ignore it. The instructions therefore say to read the comment also when the check passes.
- The words miss some answers, and point to some that call for nothing. See the numbers below. A false one costs a line: `Follow-up: none, because …`.
- Good answers often say what was not checked. So most pull requests will have at least one that the words point to.
- The words are English, like the rest of the gate.
- The gate does not look whether an issue exists, or whether anyone works on it.
- An author can avoid the words, or write "none" and a poor reason. The comment shows both to the reviewer.

## Validation

**Measured on 91 answers.** A first list of words and the one in the code gave the same numbers: the 41 from the ledger, and 50 of the 52 sample answers of the deck. The other two could be read either way.

| | Answers | Call for action | Found | Missed | Pointed to for nothing |
| --- | --- | --- | --- | --- | --- |
| Ledger | 41 | 21 | 19 | 2 | 8 |
| Deck | 50 | 32 | 25 | 7 | 0 |
| **Both** | **91** | **53** | **44** | **9** | **8** |

These numbers flatter the list. The same author sorted the answers and wrote the words, and had read the answers before. Nobody has tried it on answers from another repository.

**After ten pull requests here:** how many answers did the gate bring up, how many of them ended in a change or an issue, and how many in "none"? If most end in "none", the list is too long.

## Pros and cons of the options

### 1. The author first, then words

- Good: quiet when there is nothing to do, and it does not depend on the author alone. Bad: a list of words is never complete.

### 2. Every answer ends in a decision

- Good: nothing is left out. Bad: a line also where nothing was uncovered. The owner refused it.

### 3. Only the instructions

- Good: no rule in the gate, and an agent understands what a list of words cannot. Bad: nobody notices when the author does not do it, which is how it is today.

### 4. A model

- Good: understands the answer. Bad: refused in ADR-0006, for reasons that have not changed.

### 5. The gate opens the issues

- Good: nothing gets lost. Bad: a permission to write issues, only on GitHub, and a tracker full of things that a line would have settled.

## Follow-ups

- [x] The owner has decided: the comment shows it, the check does not fail for it, and a setting makes it fail
- [x] On approval: this record to `Accepted`, and the index
- [x] With the code: the list of words in [Detection](../DETECTION.md), the schema, the templates, the examples and [Configuration](../CONFIGURATION.md)
