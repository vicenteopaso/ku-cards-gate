# Configuration

Everything that can be set, for users of the action and of the command, and for people who work on it. **This file is the source of truth**: a new input, setting or variable is not done until it is here.

## 1. Inputs and outputs of the action

| Input | Default | Meaning |
| --- | --- | --- |
| `mode` | `block` | `block` fails the check when an answer is missing or contradicted. `advise` comments and never fails. |
| `config-path` | `.github/ku-cards.json` | Where the settings file is. |
| `github-token` | the token of the job | Used to read the diff and write the comment. |

| Output | Meaning |
| --- | --- |
| `result` | `pass`, `fail`, `advise` (open questions in advise mode), `skipped`, or `error` (the diff or the settings could not be read) |
| `open` | Numbers of the open cards, separated by commas |

In `advise` mode a diff that cannot be read gives `error`, not `pass`, although the check stays green.

## 2. The settings file

Optional. It is read **from the base branch**, so changes count after they are merged ([ADR-0008](./adr/0008-read-through-the-api.md)). They then count for every open pull request too, the next time its check runs. A mistake in it stops the gate with a message that says where.

For help in your editor, add this line. The schema is [in this repository](../schema/ku-cards.schema.json).

```text
"$schema": "https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/v0.2.0/schema/ku-cards.schema.json"
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `cards` | `{}` | For each card `"off"`, `"on"` or `"required"`. `required` asks it on every pull request, also a card that is normally optional, such as KU-20 or KU-42. |
| `ignore` | `[]` | Paths the gate does not look at. A pull request with nothing else in it is skipped. |
| `only.labels`, `only.authors` | `[]` | If set, check only pull requests with one of these labels **or** authors. |
| `skip.labels`, `skip.authors` | authors `dependabot[bot]`, `renovate[bot]` | Never check these. Wins over `only`. A list of your own replaces the default. |
| `release.branches`, `release.labels` | `[]` | When a pull request is a release: its base branch matches one of these patterns, **or** it has one of these labels. |
| `release.cards` | `[]` | Cards from KU-40 to KU-52 that a release has to answer. Without any, the comment suggests one. |
| `shuffle` | `false` | `true` asks KU-14 and two cards that change from one pull request to the next, instead of KU-14, KU-15 and KU-16 every time. `{ "fixed": "KU-20" }` keeps another card fixed. See below. |
| `ledger` | `false` | `true` keeps the answers in the folder `known-unknowns`. A path such as `"docs/known-unknowns"` names another. See below. |
| `images` | `true` | Pictures of the open cards in the comment, three at most. |
| `custom` | `[]` | Cards of your own, see below. |

Path patterns know `**`, `*` and `?`. A pattern without a slash, such as `*.md`, matches the file name in any folder. One with a slash starts at the root of the repository.

These would never match, so the gate refuses them and says what to write:

| Instead of | Write |
| --- | --- |
| `docs/`, `./docs/**`, `/docs/**` | `docs/**` |
| `*.{png,svg}` | `*.png` and `*.svg` |
| `!src/**` | only what you want to match: there are no exceptions |

A setting that is in the file twice is refused too, because only the last one would count.

### Only pull requests by agents

```json
{ "only": { "labels": ["agent"], "authors": ["my-agent[bot]"] } }
```

An author is the account that opened the pull request. Agents that work under the account of a person need a label.

### No questions about documentation

```json
{ "ignore": ["*.md", "docs/**"] }
```

### Different questions each time

```json
{ "shuffle": { "fixed": "KU-14" } }
```

KU-14 is asked on every pull request, and two more are drawn from KU-15 to KU-26. The number of the pull request decides which, so new commits do not change them. Each card has its turn before one comes back.

When an answer is "nothing" or "n/a", the check deals another card, once for each. So a pull request gets three questions, and six at most, besides those that its diff triggers.

To leave out a card that never fits your project, turn it off: `"cards": { "KU-25": "off" }`. One that is `required` is asked besides the drawn ones.

The drawn cards are known only when the pull request is open. The first check therefore fails until they are answered. That suits agents that follow their pull request.

### Keep the answers for good

```json
{ "ledger": true }
```

Each pull request then brings its answers in a new file, such as `known-unknowns/41-order-export.md`, and no longer in the description. The file is merged with the change and stays on the default branch, for everyone who can read the repository. Copy the [`README.md` for the folder](../templates/known-unknowns/README.md), which explains this to authors.

- Any name ending in `.md` will do. The number of the pull request in front keeps names apart.
- A pull request cannot change, move or delete older entries. To correct one, add a new entry that says so. A pull request with nothing but entries is not asked any questions.
- An old answer does not count again. If it has more than eight words and they are already in the ledger, the question stays open and the comment names the older entry. Case and punctuation make no difference, and a bare "nothing" is fine. Folders inside the folder are compared too, two levels down.
- When you revert a change, keep its entry.
- An entry that holds a known kind of key or password fails the check. It does not catch every secret.
- To take something out for good, such as a secret or personal data, use a label from `skip.labels`. The text stays in the history of git until you rewrite that too.

To read every answer to one card:

```bash
git grep -A 6 -E "^#+ KU-14" -- known-unknowns
```

### Questions before a release

The cards KU-40 to KU-52 are for the people who ship the change and run it. They stay out of the way until you say what a release is:

```json
{ "release": { "branches": ["production", "release/*"], "labels": ["release"] } }
```

The comment then suggests one of them under "Before it ships". To require some, name them. Nothing else is suggested then:

```json
{ "release": { "branches": ["production"], "cards": ["KU-42", "KU-48"] } }
```

### Cards of your own

```json
{
  "custom": [
    {
      "id": "PAY-01",
      "title": "Payments",
      "question": "Who on the payments team knows about this?",
      "paths": ["src/payments/**"],
      "nothing": false
    }
  ]
}
```

With `paths` the card is asked when a changed file matches. Without, it is asked every time. `"nothing": true` accepts a bare "nothing". Numbers look like `PAY-01`, and those that start with `KU-` are reserved. Add your cards to your copy of `ku-cards.md` too, so that agents know them.

## 3. Events

Use `pull_request`. The `edited` type matters: without it, a new answer does not start a new check. Running an old job again uses the description from that time, so edit the description or push instead.

**Merge queues.** A required check has to report in the queue as well. Add `merge_group:` to `on:` in the workflow. The gate has nothing to read there and reports success, because the answers were checked on the pull request. Name the concurrency group `ku-cards-${{ github.event.pull_request.number || github.ref }}`, or the runs of the queue cancel each other.

## 4. The command, for every other pipeline

GitLab, Jenkins, CircleCI, Azure DevOps, Bitbucket and others run `node src/cli.mjs` from a copy of this repository. It reads the clone it is started in with Git, and talks to no server. The ready-made jobs do clone this repository from github.com each time: pin them to a commit. Ready-made setups are in [`templates/pipelines/`](../templates/pipelines). It needs Node.js 24, Git, the whole history, and the branch that the change goes into.

| Option | Default | Meaning |
| --- | --- | --- |
| `--number` | what the tool says | Number of the pull or merge request |
| `--base` | what the tool says | The branch that the change goes into |
| `--mode` | `block` | `block` ends with exit code 1 while a question is open. `advise` does not. |
| `--config` | `.ku-cards.json` | Where the settings file is |
| `--report` | none | A folder for `ku-cards.xml` (JUnit) and `ku-cards.md` (the text of the comment) |

The number and the branch come from these variables, none of them secret. An option comes first. CircleCI has no such variables, so its setup passes both.

| Tool | Number | Branch | Also read |
| --- | --- | --- | --- |
| GitLab | `CI_MERGE_REQUEST_IID` | `CI_MERGE_REQUEST_TARGET_BRANCH_NAME` | `CI_MERGE_REQUEST_LABELS`, `CI_PROJECT_ROOT_NAMESPACE` |
| Bitbucket | `BITBUCKET_PR_ID` | `BITBUCKET_PR_DESTINATION_BRANCH` | `BITBUCKET_WORKSPACE` |
| Azure DevOps | `SYSTEM_PULLREQUEST_PULLREQUESTNUMBER`, `SYSTEM_PULLREQUEST_PULLREQUESTID` | `SYSTEM_PULLREQUEST_TARGETBRANCH` | |
| Jenkins, multibranch | `CHANGE_ID` | `CHANGE_TARGET` | |

What is different from the action:

- **The answers are always in the ledger.** The command cannot see the description. The folder is `known-unknowns` unless the settings name another.
- **No comment.** The questions are in the log of the job and in the reports.
- **It does not know the author**, and only GitLab tells it the labels. A setting that needs something unknown never skips a pull request. To leave out the bots that update packages, leave out their branches in the pipeline.
- **Missing history is an error**, also in `advise` mode: nothing was read, so nothing can be said.
- **The pipeline file belongs to the change.** Whoever can edit it can take the check out in the same pull request, in most tools. The reviewer has to notice.

## 5. Variables the action reads

Set by the runner. Nobody has to set them. `src/infra/runner.mjs` is the only module that reads them (CONSTITUTION-05).

| Variable | Secret | Used for |
| --- | --- | --- |
| `INPUT_MODE`, `INPUT_CONFIG-PATH` | No | The inputs above |
| `INPUT_GITHUB-TOKEN` | Yes | Requests to the GitHub API |
| `GITHUB_EVENT_NAME`, `GITHUB_EVENT_PATH` | No | The pull request |
| `GITHUB_REPOSITORY`, `GITHUB_API_URL`, `GITHUB_GRAPHQL_URL` | No | Where to send requests. Also works on GitHub Enterprise Server. |
| `GITHUB_WORKFLOW_REF` | No | To notice when a pull request changes the workflow of the gate |
| `GITHUB_OUTPUT`, `GITHUB_STEP_SUMMARY` | No | Where outputs and the job summary go |

Development and tests need no variables, which is what [`.env.example`](../.env.example) says.

## 6. Files that configure this repository

| File | Purpose |
| --- | --- |
| [`action.yml`](../action.yml) | Inputs, outputs and entry point of the action |
| [`.nvmrc`](../.nvmrc) | Node.js version for development and CI. The same major as `runs.using`. |
| [`package.json`](../package.json) | Development tools and commands. No runtime dependencies. |
| [`tsconfig.json`](../tsconfig.json) | Strict type checking of the JavaScript in `src/` |
| [`eslint.config.mjs`](../eslint.config.mjs) | Lint rules, including the borders between layers |
| [`.c8rc.json`](../.c8rc.json) | Coverage thresholds |
| [`.prettierrc.json`](../.prettierrc.json), [`.prettierignore`](../.prettierignore) | Formatting, and what is left alone |
| [`docs/CONSTITUTION.md`](./CONSTITUTION.md), [`sdd.yaml`](../sdd.yaml) | Invariants and the machine-readable system spec |

## 7. Adding an input or a setting (checklist)

- [ ] Spec updated ([SPEC-0005](./specs/0005-settings-and-modes/spec.md)), with a requirement and a test
- [ ] Parsed and checked in `src/domain/config.mjs` or `src/infra/runner.mjs`
- [ ] Added to `schema/ku-cards.schema.json` or `action.yml`
- [ ] Added to the tables above
- [ ] Works without it: the default changes nothing for existing users
