# Architecture

How the gate is built. The layers here mirror `standards.architecture` in [`sdd.yaml`](../sdd.yaml). When they disagree, `sdd.yaml` wins and this file is the bug.

## 1. Goals

- **Auditable.** What you read is what runs: plain modules, no bundle, no dependencies ([ADR-0005](./adr/0005-plain-javascript-no-dependencies.md)).
- **Predictable.** The same pull request always gets the same result ([ADR-0006](./adr/0006-fixed-rules-no-ai.md)).
- **Safe with strangers.** Text from a pull request stays text ([SPEC-0006](./specs/0006-untrusted-input-and-failing-closed/spec.md)).
- **Fails closed.** No pass without a complete diff (CONSTITUTION-19).

Non-goals: understanding code, judging whether an answer is true, looking at files that did not change.

## 2. System context

```mermaid
flowchart LR
  A[Author, agent or reviewer] -->|answers in a comment| PR[Pull request]
  PR -->|pull_request| G[The check]
  PR -->|issue_comment| W[Workflow for answers]
  G <-->|diff, settings, comments| API[GitHub API]
  W <-->|the same| API
  W -->|runs it again if its result has changed| G
  API --> B[One comment with the cards and answers]
  PR -.->|merged, with a ledger| S[Workflow that keeps them]
  S -.->|a Git note| L[The merged commit]
```

There is no server, no database and no account. The only data that leaves the job is the comment, and it goes to the pull request it came from. A second action listens to comments and brings the first up to date ([ADR-0016](./adr/0016-answers-in-one-comment.md)). With a ledger, a third and optional one attaches the answers to the commit after the merge ([ADR-0018](./adr/0018-the-ledger-as-git-notes.md)).

## 3. Layers and boundaries

| Layer | Folder | Responsibility | May import |
| --- | --- | --- | --- |
| UI | `src/ui` | Builds the comment and the messages of the check | domain |
| App | `src/app`, `src/main.mjs`, `src/answer.mjs`, `src/save.mjs`, `src/cli.mjs` | Runs the gate once, follows an answer, or keeps the answers after a merge, in order | ui, domain, infra |
| Domain | `src/domain` | All rules: parse, detect, judge, make text safe | nothing |
| Infra | `src/infra` | GitHub API, runner, Git, terminal, vendored cards | domain |

Rules (CONSTITUTION-04 to CONSTITUTION-07):

1. Dependencies point to the domain. The domain has no I/O, no clock and no randomness.
2. `src/infra/runner.mjs` is the only module that sees the token. It and `src/infra/terminal.mjs` are the only ones that see the environment.
   `src/infra/git.mjs` is the only one that starts a process, and only the command uses it ([ADR-0013](./adr/0013-one-command-for-every-other-pipeline.md)).
   `src/infra/runs.mjs` is the only one that starts a run again, and only the action for answers uses it ([ADR-0016](./adr/0016-answers-in-one-comment.md)).
   `src/infra/store.mjs` is the only one that writes to a repository, and only the action that keeps the answers uses it ([ADR-0018](./adr/0018-the-ledger-as-git-notes.md)).
3. Outside data is checked in `src/domain/event.mjs` or `src/domain/config.mjs` before anything uses it.
4. Untrusted text is shown and printed only through `src/domain/text.mjs`.
5. A new layer needs an ADR and an `sdd.yaml` update.

`no-restricted-imports` in [`eslint.config.mjs`](../eslint.config.mjs) enforces the borders.

## 4. One run

```mermaid
sequenceDiagram
  participant M as main
  participant I as infra
  participant A as app/gate
  participant D as domain
  participant U as ui/comment
  M->>I: read inputs and event
  M->>A: run
  A->>I: settings from the base branch
  A->>D: parse settings, skip this one?
  A->>I: list of changed files, all pages
  A->>I: comments, and who may write
  A->>D: read patches, compare the counts
  D-->>I: file text, if a patch is missing
  A->>D: choose the answers that count, detect, judge
  A->>U: write the comment
  A->>I: post or replace it, fold the comments it stands in for
  A-->>M: result, summary
  M->>I: outputs, job summary, exit code
```

If something cannot be read, `NotChecked` ends the run. It can turn into a red check or a warning, never into a pass.

**After a comment,** `src/answer.mjs` runs instead. It waits for a check that is under way, then runs the same gate with the same settings, so the comment is up to date. If the verdict is not the one of the last check, it runs that check again.

**After a merge, with a ledger,** `src/save.mjs` runs. It asks GitHub which pull requests the new commits belong to, takes the answers from their comments with the same rules, and adds one Git note for each. Several runs may do this at once, and none waits for another. So each step looks at how things are now, tries, and starts again when another run was faster. [The plan of SPEC-0008](./specs/0008-keep-a-ledger/plan.md) has the steps.

## 5. Data and contracts

- The shapes that modules share are in [`types/index.d.ts`](../types/index.d.ts).
- `cards.json` comes from [ku-cards](https://github.com/vicenteopaso/ku-cards) at one version ([ADR-0009](./adr/0009-vendor-the-cards.md)). A card names its trigger, and a detector serves a trigger. No detector knows a card number.
- Public contracts, which need a major version to break: inputs and outputs, the settings file, the answer format, the result values.

## 6. Directory map

```text
action.yml              What GitHub reads: the check
answer/action.yml       The same for the action that reads the answers
save/action.yml         The same for the action that keeps them
src/
  main.mjs              Entry point of the check
  cli.mjs               Entry point of the command
  answer.mjs            Entry point of the action that reads the answers
  save.mjs              Entry point of the action that keeps them
  app/gate.mjs          One run, from event to result
  app/answer.mjs        From a comment to a check that is up to date
  app/replies.mjs       The comments, and who may answer
  app/save.mjs          From a merge to its note
  domain/               Rules
    answers.mjs           finds answers in a text
    byline.mjs            who wrote an answer, and who has to
    config.mjs            the settings file
    diff.mjs              patches, globs, unread files
    entry.mjs             the text of a note
    event.mjs             checks for outside data
    followup.mjs          does an answer call for action?
    judge.mjs             answers next to findings
    ledger.mjs            older entries, and what a pull request does to them
    replies.mjs           which comments count, and which to fold
    suggest.mjs           which question to hand to the reviewer
    text.mjs              makes text safe
    detect/               one file for each trigger, and the contradictions
  infra/                GitHub API, runner, Git, terminal, vendored cards
  ui/                   The comment and the messages, the log and the report of the command
types/                  Shared shapes, for the type checker only
vendor/ku-cards/        The cards, under their own licence
schema/                 JSON schema of the settings file
templates/              What users copy into their repository
examples/               Two sample pull requests and the real output
scripts/                Governance checks from the template, the generators, and what makes the pictures
test/                   unit, e2e, a11y, and the local stand-in for GitHub
docs/                   Governance, standards, ADRs, specs
```

## 7. Where does it go?

- **A new way to add a dependency, a new test framework:** `src/domain/detect/`, with a test that triggers and one that must not, and a line in [Detection](./DETECTION.md).
- **A new trigger:** first a card in ku-cards that names it, then a detector and an entry in `src/domain/detect/index.mjs`.
- **Another way to write an answer:** `src/domain/answers.mjs`. Another way to sign one: `src/domain/byline.mjs`.
- **Words that call for action:** `src/domain/followup.mjs`, with a test that triggers and one that must not, and the table in [Detection](./DETECTION.md).
- **Other words in the comment:** `src/ui/comment.mjs`, and how the cards are laid out: `src/ui/cards.mjs`. Then `pnpm generate`.
- **A new setting:** the checklist in [Configuration §7](./CONFIGURATION.md).

## 8. Related

[Constitution](./CONSTITUTION.md) · [SDD Guide](./SDD_GUIDE.md) · [Engineering Standards](./ENGINEERING_STANDARDS.md) · [ADR index](./adr/README.md)
