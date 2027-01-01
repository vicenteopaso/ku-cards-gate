# ADR-0017: Who has to answer is a setting, and a line says who did

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2027-01-02                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Product                                |
| **Related**    | SPEC-0012, ADR-0006, ADR-0016, CONSTITUTION-21 |

## Context and problem statement

The owner wants to decide whether a person, an agent, or either of them has to answer. The gate has to tell them apart. GitHub knows accounts, not who is typing: most coding agents work with the account and the token of the person who started them.

## Decision drivers

- The owner chooses, for all cards or for one.
- No false promise. What cannot be known is said (CONSTITUTION-21).
- No cost for teams that do not care who answers.
- An agent that follows its instructions is told apart reliably.

## Considered options

1. **A setting, the account, and a line with which the writer signs**
2. The account alone
3. A list of accounts of agents in the settings
4. A reaction or an approval by a person as proof
5. Look at the style of the text

## Decision

**Chosen option:** 1.

```json
{ "answeredBy": { "default": "ai", "KU-05": "human" } }
```

- **The account goes first.** What a bot or an app posts was written by an agent, whatever the text says.
- **Otherwise the text says it,** with `Answered-by: human` or `Answered-by: Claude`. The line with the robot emoji that some tools add counts as well.
- **Without either, nobody knows.** Where either may answer, that is fine. Where the setting asks for one of them, the card stays open, and the comment asks who it was.
- **The wrong one leaves a draft.** An agent can prepare an answer for a person. It stays in sight, marked as a draft, until a person has answered.
- **The instructions for agents** say: sign with your name, never as a person, and leave the cards for people to people.

**What this enforces, and what it does not.** It holds an honest agent and an honest person to the rule. An agent that signs as a person, on the account of a person, gets through, and no check on GitHub can see it. Who needs more gives agents an account of their own, such as a GitHub App. Then the account decides, and no line can change it.

### Consequences

**Positive**

- Three policies with one word, and exceptions for single cards, such as "a person says who gets new access".
- Every answer on the board says who gave it, with a link to where.
- With a ledger, that stays with the answer.

**Negative**

- One more line to write, where the setting asks for a person or an agent.
- The limit above. The documentation says it wherever the setting is explained.

## Pros and cons of the options

### 1. Setting, account and signature

- Good: works with the way agents are used today. Bad: a signature can lie.

### 2. The account alone

- Good: nothing to write, nothing to fake. Bad: wrong for most teams, where the agent uses the account of a person. Its answers would all count as those of a person.

### 3. A list of accounts

- Good: exact for teams that have such accounts. Bad: GitHub already marks apps and bots, and a list does not help with shared accounts.

### 4. A reaction or an approval

- Good: a click is easy. Bad: an agent can click too, with the same token. And a click is no answer.

### 5. The style of the text

- Good: nothing to write. Bad: a guess, with a model or without one. Refused in ADR-0006.
