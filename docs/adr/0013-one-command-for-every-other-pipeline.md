# ADR-0013: One command for every other pipeline

|                |                                        |
| -------------- | -------------------------------------- |
| **Status**     | Accepted                               |
| **Date**       | 2026-12-26                             |
| **Deciders**   | vicenteopaso                           |
| **Area**       | Architecture                           |
| **Related**    | SPEC-0010, ADR-0005, ADR-0008, ADR-0012 |

## Context and problem statement

The gate works on GitHub only. The owner wants it in GitLab, Jenkins, CircleCI, Azure DevOps, Bitbucket and others, with as few options as possible that cover as much as possible. How does the gate read a change and show its result there?

## Decision drivers

- One thing to maintain, not one for each tool.
- The same questions and the same verdict as on GitHub.
- No keys, and no data to any other host (CONSTITUTION-20).
- Never a pass when the change could not be read.

## Considered options

1. **One command that reads the clone with Git**
2. An adapter for the API of each host
3. A plugin for each tool

## Decision

**Chosen option:** 1. `src/cli.mjs` runs the same gate as the action. In place of the GitHub API it gets a module that reads two commits with `git`. The answers come from the ledger, which is in the repository since ADR-0012. The result goes to the log, and to a JUnit file that all of these tools can show.

For this, one rule gets one exception. Until now nothing in `src/` could start a process. Now `src/infra/git.mjs` can, under these limits:

- It starts `git` and nothing else, without a shell, with its arguments as a list.
- It only reads. It has no command that writes, fetches or talks to a server.
- The action never loads it. Lint refuses `node:child_process` everywhere else in `src/`.

### Consequences

**Positive**

- One command covers every tool that can run Node.js and Git. A setup is a few lines of its own language.
- No token at all, which is less than the action needs.
- The questions, the detectors and the settings are the same code.

**Negative**

- No comment. The reviewer finds the questions in the log or in the test report.
- The description cannot be read, so the ledger is not optional there.
- In most tools the author of a change can edit the pipeline in it, and so remove the check.
- The maintainers can run the command, but not every tool. Each setup counts as untried until somebody reports that it works.

## Validation

`test/e2e/cli.test.mjs` runs the command and the lines of each setup in real repositories. On five pull requests of this repository, the module read the same files and lines as the GitHub API did.

## Pros and cons of the options

### 1. A command that reads with Git

- Good: one code path, no keys. Bad: starts a process, and has no comment.

### 2. An API adapter for each host

- Good: a comment everywhere. Bad: a key with write access for each host, four APIs to follow, and hosts that CONSTITUTION-20 rules out.

### 3. A plugin for each tool

- Good: feels native. Bad: five things to publish and keep up to date, some in other languages.
