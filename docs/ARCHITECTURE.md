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
  A[Author or agent] -->|writes answers in the description| PR[Pull request]
  PR -->|event| G[Gate, in a workflow]
  G <-->|diff, settings, comment| API[GitHub API]
  G -->|result| C[Check]
  API --> R[Reviewer reads the comment]
  PR -.->|merged, with a ledger| S[Second workflow]
  S -.->|one file with the answers| L[Default branch]
```

There is no server, no database and no account. The only data that leaves the job is the comment, and it goes to the pull request it came from. With a ledger, a second and optional action writes the answers into the same repository after the merge ([ADR-0014](./adr/0014-the-gate-keeps-the-answers.md)).

## 3. Layers and boundaries

| Layer | Folder | Responsibility | May import |
| --- | --- | --- | --- |
| UI | `src/ui` | Builds the comment and the messages of the check | domain |
| App | `src/app`, `src/main.mjs`, `src/cli.mjs`, `src/save.mjs` | Runs the gate once, or the saving after a merge, in order | ui, domain, infra |
| Domain | `src/domain` | All rules: parse, detect, judge, make text safe | nothing |
| Infra | `src/infra` | GitHub API, runner, Git, terminal, vendored cards | domain |

Rules (CONSTITUTION-04 to CONSTITUTION-07):

1. Dependencies point to the domain. The domain has no I/O, no clock and no randomness.
2. `src/infra/runner.mjs` is the only module that sees the token. It and `src/infra/terminal.mjs` are the only ones that see the environment.
   `src/infra/git.mjs` is the only one that starts a process, and only the command uses it ([ADR-0013](./adr/0013-one-command-for-every-other-pipeline.md)).
   `src/infra/store.mjs` is the only one that writes files to a repository, and only the action that saves uses it ([ADR-0014](./adr/0014-the-gate-keeps-the-answers.md)).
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
  A->>D: read patches, compare the counts
  D-->>I: file text, if a patch is missing
  A->>D: detect, parse answers, judge
  A->>U: write the comment
  A->>I: post or replace it
  A-->>M: result, summary
  M->>I: outputs, job summary, exit code
```

If something cannot be read, `NotChecked` ends the run. It can turn into a red check or a warning, never into a pass.

**After a merge, with a ledger,** `src/save.mjs` runs instead. It asks GitHub which pull requests the new commits belong to, takes the answers from each description with the same parser, and adds one file for each. Several runs may do this at once, and none waits for another. So each step looks at how things are now, tries, and starts again when another run was faster. [The plan of SPEC-0008](./specs/0008-keep-a-ledger/plan.md) has the steps.

## 5. Data and contracts

- The shapes that modules share are in [`types/index.d.ts`](../types/index.d.ts).
- `cards.json` comes from [ku-cards](https://github.com/vicenteopaso/ku-cards) at one version ([ADR-0009](./adr/0009-vendor-the-cards.md)). A card names its trigger, and a detector serves a trigger. No detector knows a card number.
- Public contracts, which need a major version to break: inputs and outputs, the settings file, the answer format, the result values.

## 6. Directory map

```text
action.yml              What GitHub reads: the check
save/action.yml         The same for the action that saves the answers
src/
  main.mjs              Entry point of the check
  cli.mjs               Entry point of the command
  save.mjs              Entry point of the action that saves
  app/gate.mjs          One run, from event to result
  app/save.mjs          From a merge to its file in the ledger
  domain/               Rules
    answers.mjs           finds answers in a description
    config.mjs            the settings file
    diff.mjs              patches, globs, unread files
    entry.mjs             name and text of a file in the ledger
    event.mjs             checks for outside data
    followup.mjs          does an answer call for action?
    judge.mjs             answers next to findings
    ledger.mjs            older entries, and what a pull request does to them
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
scripts/                Governance checks from the template, and the generators
test/                   unit, e2e, a11y, and the local stand-in for GitHub
docs/                   Governance, standards, ADRs, specs
```

## 7. Where does it go?

- **A new way to add a dependency, a new test framework:** `src/domain/detect/`, with a test that triggers and one that must not, and a line in [Detection](./DETECTION.md).
- **A new trigger:** first a card in ku-cards that names it, then a detector and an entry in `src/domain/detect/index.mjs`.
- **Another way to write an answer:** `src/domain/answers.mjs`.
- **Words that call for action:** `src/domain/followup.mjs`, with a test that triggers and one that must not, and the table in [Detection](./DETECTION.md).
- **Other words in the comment:** `src/ui/comment.mjs`, then `pnpm generate`.
- **A new setting:** the checklist in [Configuration §7](./CONFIGURATION.md).

## 8. Related

[Constitution](./CONSTITUTION.md) · [SDD Guide](./SDD_GUIDE.md) · [Engineering Standards](./ENGINEERING_STANDARDS.md) · [ADR index](./adr/README.md)
