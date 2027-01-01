# Configuration

Everything that can be set, for users of the action and of the command, and for people who work on it. **This file is the source of truth**: a new input, setting or variable is not done until it is here.

## 1. Inputs and outputs of the action

The check, `vicenteopaso/ku-cards-gate`:

| Input | Default | Meaning |
| --- | --- | --- |
| `mode` | empty | `block` or `advise`. Goes before `mode` in the settings file. Better leave it empty: the action that reads the answers knows only the settings file. |
| `config-path` | `.github/ku-cards.json` | Where the settings file is. |
| `github-token` | the token of the job | Used to read the diff and write the comment. |

| Output | Meaning |
| --- | --- |
| `result` | `pass`, `fail`, `advise` (open questions in advise mode), `skipped`, or `error` (the diff or the settings could not be read) |
| `open` | Numbers of the open cards, separated by commas |

The action that reads the answers, `vicenteopaso/ku-cards-gate/answer`, has no outputs:

| Input | Default | Meaning |
| --- | --- | --- |
| `workflow` | `ku-cards.yml` | Name of the file in `.github/workflows` that holds the check. |
| `config-path` | `.github/ku-cards.json` | Where the settings file is. It is read from the base branch. |
| `github-token` | the token of the job | Used to read the comments, to write the one of the gate, to fold the others, and to run the check again. |

The optional action that keeps the answers after a merge, `vicenteopaso/ku-cards-gate/save`, has none either:

| Input | Default | Meaning |
| --- | --- | --- |
| `number` | none | Number of a merged pull request whose answers are missing. Empty after a push. |
| `config-path` | `.github/ku-cards.json` | Where the settings file is. It is read from the default branch. |
| `github-token` | the token of the job | Used to find the merged pull request, to read its comments and to write the note. |

In `advise` mode a diff that cannot be read gives `error`, not `pass`, although the check stays green.

## 2. The settings file

Optional. It is read **from the base branch**, so changes count after they are merged ([ADR-0008](./adr/0008-read-through-the-api.md)). They then count for every open pull request too, the next time its check runs. A mistake in it stops the gate with a message that says where.

For help in your editor, add this line. The schema is [in this repository](../schema/ku-cards.schema.json).

```text
"$schema": "https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/v0.4.0/schema/ku-cards.schema.json"
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `mode` | `"block"` | `"block"` fails the check when an answer is missing or contradicted. `"advise"` comments and never fails. |
| `answeredBy` | `"either"` | Who has to answer: `"human"`, `"ai"` or `"either"`, for all cards or for single ones. See below. |
| `cards` | `{}` | For each card `"off"`, `"on"` or `"required"`. `required` asks it on every pull request, also a card that is normally optional, such as KU-20 or KU-42. |
| `ignore` | `[]` | Paths the gate does not look at. A pull request with nothing else in it is skipped. |
| `only.labels`, `only.authors` | `[]` | If set, check only pull requests with one of these labels **or** authors. |
| `skip.labels`, `skip.authors` | authors `dependabot[bot]`, `renovate[bot]` | Never check these. Wins over `only`. A list of your own replaces the default. |
| `release.branches`, `release.labels` | `[]` | When a pull request is a release: its base branch matches one of these patterns, **or** it has one of these labels. |
| `release.cards` | `[]` | Cards from KU-40 to KU-52 that a release has to answer. Without any, the comment suggests one. |
| `shuffle` | `false` | `true` asks KU-14 and two cards that change from one pull request to the next, instead of KU-14, KU-15 and KU-16 every time. `{ "fixed": "KU-20" }` keeps another card fixed. See below. |
| `ledger` | `false` | `true` keeps the answers with the merged commit. Needs one more workflow, see below. A path such as `"docs/known-unknowns"` does the same, and names the folder for entries that are files. |
| `followUps` | `"show"` | What happens when an answer calls for action and nobody says what happens with it. `"show"` points it out. `"block"` also fails the check. See below. |
| `images` | `true` | The cards as pictures in the comment, twelve at most. The text says the same without them. |
| `custom` | `[]` | Cards of your own, see below. |

Path patterns know `**`, `*` and `?`. A pattern without a slash, such as `*.md`, matches the file name in any folder. One with a slash starts at the root of the repository.

These would never match, so the gate refuses them and says what to write:

| Instead of | Write |
| --- | --- |
| `docs/`, `./docs/**`, `/docs/**` | `docs/**` |
| `*.{png,svg}` | `*.png` and `*.svg` |
| `!src/**` | only what you want to match: there are no exceptions |

A setting that is in the file twice is refused too, because only the last one would count.

### Who has to answer

```json
{ "answeredBy": "human" }
```

| Value | Who can close a card |
| --- | --- |
| `"either"` | A person or an agent. Nobody has to say who they are. |
| `"human"` | Only a person |
| `"ai"` | Only an agent |

Single cards can differ, also [your own](#cards-of-your-own). Here a person says who gets new access and what the tests do not catch. The agent answers everything else:

```json
{ "answeredBy": { "default": "ai", "KU-05": "human", "KU-15": "human" } }
```

**How the gate knows who it was.** What a bot or an app posts was written by an agent. For all other accounts, a line below the answer says it:

```text
Answered-by: human
Answered-by: Claude
```

One line at the end of a comment counts for every answer in it that has none of its own. The line with a robot emoji that some tools add counts as an agent too.

**An answer from the wrong one is a draft.** It stays in the comment, and the card stays open until the right one has answered. So an agent can prepare what a person has to say.

**What this cannot do.** An agent that works with the account of a person and signs as one looks like that person. GitHub shows accounts, and not who is typing. `ku-cards.md` tells agents to sign with their own name. If you need more than that, give your agents an account of their own, such as a GitHub App. Then no line can change who they are.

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

The drawn cards are known only when the pull request is open. The first check therefore fails until somebody answers them in a comment. That needs no new commit. It suits agents that follow their pull request.

### Follow up on an answer

An answer such as "I did not test the refund" is a good one, and it may call for action. The gate looks for [words that say so](./DETECTION.md#when-an-answer-calls-for-action). It puts such an answer at the top of the comment and warns next to the check, which can still pass. Any of these deals with it:

- Change it in the pull request, and correct the answer.
- Open an issue, and link it below the answer: `Follow-up: #58`. A link to Jira, Linear or GitLab works too.
- Say why it can stay: `Follow-up: none, the endpoint is internal and has two users.` A single word such as "none" or "later" is not enough.

`Follow-up: open, the owner decides` keeps it at the top until somebody has decided.

To make the check fail until every such answer is dealt with:

```json
{ "followUps": "block" }
```

The merge waits only if the check is a required one. In `advise` mode it never fails. Answers that nobody asked for are shown and never fail it.

### Keep the answers for good

```json
{ "ledger": true }
```

After the merge, a workflow attaches the answers to the merged commit, as a [Git note](https://git-scm.com/docs/git-notes). Nothing else happens: no commit on a branch, no pull request, no CI, no deployment. It works with a protected default branch as well.

**Set it up on GitHub:** copy the [workflow that keeps the answers](../templates/.github/workflows/ku-cards-save.yml) to `.github/workflows/ku-cards-save.yml`. If your default branch is not `main`, change that name in it.

**Read the answers**

On GitHub, at `https://github.com/<owner>/<repository>/commits/refs/notes/ku-cards`. Each line there is one pull request, and the comment of the gate links to that page. No menu leads to it, and GitHub does not show a note next to its commit.

With Git you see them next to the code. A clone does not bring them along, so get them with:

```bash
git fetch origin refs/notes/ku-cards:refs/notes/ku-cards
```

To have every `git fetch` in this clone do it: `git config --add remote.origin.fetch "+refs/notes/ku-cards:refs/notes/ku-cards"`. Then:

| To see | Run |
| --- | --- |
| The history with its answers | `git log --notes=ku-cards` |
| What was not known about one commit, such as the one that `git blame` names | `git notes --ref=ku-cards show <commit>` |
| Every answer to one card | `git grep -A 6 -E "^#+ KU-14" refs/notes/ku-cards` |

A note has the title, the number and the address of the pull request, and each answer with who gave it.

**What the workflow does**

- **It needs `contents: write` and `pull-requests: read`.** It runs after the merge, and runs nothing from the pull request.
- **An answer is missing?** For example because the merge message had `[skip ci]`. Start the workflow by hand with the number of the pull request.
- **A key or password in an answer** stops it, for the known kinds. Replace that key, take it out of the comment, then start the workflow by hand.
- **A note stays as it is,** also when you start the workflow once more. Whoever may write to the repository can still change notes with Git. Their history shows it.

**What the check does with a ledger**

- An old answer does not count again. If it has more than eight words and they are already in the ledger, the question stays open and the comment names the older entry. Case and punctuation make no difference, and a bare "nothing" is fine.
- A known kind of key or password in an answer fails the check. It does not catch every secret.
- If no workflow keeps the answers, the comment says so.
- When you revert a change, its note stays with the first commit.

**Entries that are files**

Before version 0.4, the answers were saved as files in the folder `known-unknowns`. In pipelines outside GitHub they still are. All of this goes on:

- Files that are there stay where they are, and new answers are compared with them, also two folders down.
- A pull request cannot change, move or delete them. To correct one, say so in an answer in a new pull request.
- A new file with answers in a pull request counts. Where a file and a comment answer the same card, the comment counts. A pull request with nothing but such files is not asked any questions.
- To take something out for good, such as a secret or personal data, use a label from `skip.labels`. The text stays in the history of git until you rewrite that too.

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

With `paths` the card is asked when a changed file matches. Without, it is asked every time. `"nothing": true` accepts a bare "nothing". Numbers look like `PAY-01`, and those that start with `KU-` are reserved. On GitHub, add `PAY-` to the condition in `ku-cards-answers.yml`, where a comment says how. Add your cards to your copy of `ku-cards.md` too, so that agents know them.

## 3. Events

| Workflow | Event | What it is for |
| --- | --- | --- |
| [`ku-cards.yml`](../templates/.github/workflows/ku-cards.yml) | `pull_request` | The check |
| [`ku-cards-answers.yml`](../templates/.github/workflows/ku-cards-answers.yml) | `issue_comment`: `created`, `edited`, `deleted` | Puts an answer on its card, and runs the check again if its result has changed |
| [`ku-cards-save.yml`](../templates/.github/workflows/ku-cards-save.yml), optional | `push` to the default branch | Keeps the answers |

**Answering starts nothing else.** A comment is no event for workflows that run on a push or on a pull request. The gate runs only its own check again, and only when the result changes. Keep the check in a file of its own, because GitHub runs a whole file again or its failed jobs.

**What counts as an answer**

- Comments by the author of the pull request, by bots, and by accounts that may write to the repository. A comment by anybody else counts for nothing.
- The author can write answers in any of the usual forms. Everybody else needs a heading with the number of the card, such as `### KU-14`. Quoted lines never count.
- The newest answer to a card. To take one back, edit or delete the comment.
- Write the number with its hyphen. The workflow looks for `KU-` before it starts.
- The description counts for nothing on GitHub. If it has answers, the comment says so.

**Good to know**

- The pull request that adds these workflows has no `ku-cards-answers.yml` on the default branch yet. Run its check again by hand after you have answered.
- On a pull request from a fork, the check may not write a comment. Its questions are in the summary of the job. With the first answer the comment appears too.
- GitHub runs nothing again that is older than 30 days. Push something then.
- Is the file with the check not called `ku-cards.yml`? Name it in the input `workflow` of the action that reads the answers.

**Merge queues.** A required check has to report in the queue as well. Add `merge_group:` to `on:` in the workflow. The gate has nothing to read there and reports success, because the answers were checked on the pull request. Name the concurrency group `ku-cards-${{ github.event.pull_request.number || github.ref }}`, or the runs of the queue cancel each other.

## 4. The command, for every other pipeline

GitLab, Jenkins, CircleCI, Azure DevOps, Bitbucket and others run `node src/cli.mjs` from a copy of this repository. It reads the clone it is started in with Git, and talks to no server. The ready-made jobs do clone this repository from github.com each time: pin them to a commit. Ready-made setups are in [`templates/pipelines/`](../templates/pipelines). It needs Node.js 24, Git, the whole history, and the branch that the change goes into.

| Option | Default | Meaning |
| --- | --- | --- |
| `--number` | what the tool says | Number of the pull or merge request |
| `--base` | what the tool says | The branch that the change goes into |
| `--description-file` | none | A file with the description of the pull or merge request, where the author has answered. The pipeline fetches the text, the command does not. If the file cannot be read, the result is an error. |
| `--mode` | the settings, or `block` | `block` ends with exit code 1 while a question is open. `advise` does not. |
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

- **Where the answers are** depends on the pipeline. With `--description-file` they are in the description. The setup for GitLab does this. Without it, the command cannot see the description. The answers are then in a new file in the folder `known-unknowns`, unless the settings name another.
- **An edited description may start nothing.** GitLab starts no pipeline for it. Run the job again: it fetches the text anew.
- **Nothing is saved after the merge.** With `--description-file` and `ledger`, an author who wants to keep the answers adds them as a file.
- **The mode** is the option `--mode`, or `mode` in the settings file without it.
- **No account is behind an answer.** With `answeredBy`, only the line `Answered-by:` says who wrote it, also for a bot.
- **No comment.** The questions are in the log of the job and in the reports.
- **It does not know the author**, and only GitLab tells it the labels. A setting that needs something unknown never skips a pull request. To leave out the bots that update packages, leave out their branches in the pipeline.
- **Missing history is an error**, also in `advise` mode: nothing was read, so nothing can be said.
- **The pipeline file belongs to the change.** Whoever can edit it can take the check out in the same pull request, in most tools. The reviewer has to notice.

## 5. Variables the action reads

Set by the runner, for the check and for the two other actions. Nobody has to set them. `src/infra/runner.mjs` is the only module that reads them (CONSTITUTION-05).

| Variable | Secret | Used for |
| --- | --- | --- |
| `INPUT_MODE`, `INPUT_CONFIG-PATH`, `INPUT_WORKFLOW`, `INPUT_NUMBER` | No | The inputs above |
| `INPUT_GITHUB-TOKEN` | Yes | Requests to the GitHub API |
| `GITHUB_EVENT_NAME`, `GITHUB_EVENT_PATH` | No | The pull request, the comment, or the push after a merge |
| `GITHUB_REPOSITORY`, `GITHUB_API_URL`, `GITHUB_GRAPHQL_URL` | No | Where to send requests. Also works on GitHub Enterprise Server. |
| `GITHUB_WORKFLOW_REF` | No | To notice when a pull request changes the workflow of the gate |
| `GITHUB_ACTION_REPOSITORY`, `GITHUB_ACTION_REF` | No | Which version of the gate runs, for the address of the pictures of answered cards |
| `GITHUB_OUTPUT`, `GITHUB_STEP_SUMMARY` | No | Where outputs and the job summary go |

Development and tests need no variables, which is what [`.env.example`](../.env.example) says.

## 6. Files that configure this repository

| File | Purpose |
| --- | --- |
| [`action.yml`](../action.yml), [`answer/action.yml`](../answer/action.yml), [`save/action.yml`](../save/action.yml) | Inputs, outputs and entry points of the check, of the action that reads the answers and of the one that keeps them |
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
- [ ] Added to `schema/ku-cards.schema.json`, `action.yml`, `answer/action.yml` or `save/action.yml`
- [ ] Added to the tables above
- [ ] Works without it: the default changes nothing for existing users
