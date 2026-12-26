# ADR-0008: Read through the API, settings from the base branch

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2026-12-24                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Security                               |
| **Related**    | SPEC-0005, SPEC-0006, CONSTITUTION-19  |

## Context and problem statement

The gate needs the diff, the description and its settings. A checkout would give it all of the repository, and with it code from the pull request next to a token that can write.

## Decision drivers

- A pull request is untrusted.
- A pull request must not loosen its own gate.
- An incomplete diff must never look like a clean one.

## Considered options

1. **GitHub API only, no checkout**
2. Checkout and `git diff`
3. `pull_request_target`, to be able to comment on forks

## Decision

**Chosen option:** 1.

- The description comes from the event, the diff from the API.
- Settings are read at the base commit. The comment points out when a pull request changes the settings or the workflow of the gate.
- The number of lines in each patch is compared with the number GitHub reports, and the number of files with the number in the pull request. If a patch is missing or cut short, the gate reads the file from both commits. If that fails too, the result is "Not checked".
- If the comment cannot be written, the result does not change, and the text goes to the job summary. That covers forks, whose token is read-only.

### Consequences

**Positive**

- Nothing from the pull request ever runs.

**Negative**

- The gate sees changed lines only. It cannot tell whether a host is used elsewhere in the repository. `.env.example` on the base branch is the one exception.
- A new setting has no effect on the pull request that adds it.
- Pull requests with more than 3,000 files cannot be checked, because GitHub lists no more.

## Validation

- End-to-end tests for missing patches, short patches, missing files, failing requests and read-only tokens.

## Pros and cons of the options

### 1. API only

- Good: safe, quick, no setup. Bad: sees less.

### 2. Checkout

- Good: sees everything. Bad: untrusted code next to a token, slow on large repositories.

### 3. `pull_request_target`

- Good: comments on forks. Bad: the event behind many real attacks on workflows.
