<img src=".github/logo.svg" width="96" height="96" alt="">

# KU Cards gate

**A check that asks a pull request what it does not know, and shows the answers to the reviewer.** For GitHub, GitLab and any other pipeline.

<p>
  <img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-01.png" width="200" alt="Card KU-01. What did you add that someone else maintains?">
  <img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-14.png" width="200" alt="Card KU-14. What did you assume and never check?">
  <img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-40.png" width="200" alt="Card KU-40. If this breaks at 3 a.m., what do you check first?">
</p>

[KU Cards](https://github.com/vicenteopaso/ku-cards) is short for **Known Unknowns Cards**, and it is meant to sound like "cue cards". A cue card prompts a speaker on what to say. These prompt an AI coding agent on what to admit.

A confident guess that nobody flagged is harder to catch than a bug, because it looks finished. So each pull request carries short answers to a few pointed questions, and this gate turns them into a clear list of what is not known about the change.

| Word | Meaning |
| --- | --- |
| **Card** | A question. |
| **Answer** | What the agent or author writes in the pull request description. |
| **Gate** | This check. It reads the answers next to the diff. |

## What the reviewer sees

One comment, updated in place. This is what the gate really writes for a [sample pull request](./examples) with three good answers and four open questions:

<!-- example:start -->

<table><tr><td>

## Known unknowns for this PR

3 of 7 questions answered. Still open: **KU-01**, **KU-04**, **KU-11** and **KU-15**. **2 answers call for action.**

### Call for action

- **KU-03**: `still fails` and `did not test`
- **KU-14**: `did not try`

The words above say that something was not tried, is missing or is left to do, and nothing says what happens with it. The check does not wait for this, so please look at it before the merge. For each one, do one of these:

1. Change it in this pull request, and correct the answer.
2. Open an issue, and link it below the answer, such as `Follow-up: #58`.
3. Say below the answer why it can stay, such as `Follow-up: none, the button is hidden until it works.`

Not yours to decide? Write `Follow-up: open` and who decides. Then it stays at the top until somebody has.

### The answers

**What happens when the service you now call says no?** <sub>KU-03. In the diff: `api.stripe.com`</sub>
> If `api.stripe.com` still fails after three tries, the customer sees "Payment not completed" and nothing is charged. I did not test what happens when Stripe answers after our own timeout.

**What did you assume and never check?** <sub>KU-14</sub>
> That Stripe treats two requests with the same idempotency key as one. Their documentation says so. I did not try it.

**What did you add that nobody asked for?** <sub>KU-16</sub>
> I also moved the timeout to a constant. It is not needed for this change.

### Still open

<table>
<tr><td width="186"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/01-new-dependency.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-01.png" width="160" alt="Card KU-01"></a></td><td>

**KU-01: What did you add that someone else maintains?**

The diff adds `p-retry` (`package.json:16`), and the answer does not name it.

</td></tr>
<tr><td width="186"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/04-silenced-test.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-04.png" width="160" alt="Card KU-04"></a></td><td>

**KU-04: Which test did you silence, and what was it checking?**

The answer says nothing, but the diff skips `refunds a cancelled order once` (`src/payments/charge.test.ts:32`).

</td></tr>
<tr><td width="186"><a href="https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/cards/11-limit-change.md"><img src="https://raw.githubusercontent.com/vicenteopaso/ku-cards/v0.1.0/dist/png/KU-11.png" width="160" alt="Card KU-11"></a></td><td>

**KU-11: What happens at ten times the load?**

The diff sets `TIMEOUT` (`src/payments/charge.ts:4`) and `retries` (`src/payments/charge.ts:9`). There is no answer yet.

</td></tr>
</table>

**KU-15: Which test would fail if you were wrong, and did you run it?**

There is no answer yet.

To answer, edit the description of this pull request and write under a heading such as `### KU-01`. The check then runs again.

### A question you could ask the author

**What must the next person know before changing this?** <sub>KU-32</sub>

Optional and not checked. Ask it in your review if the answer would change your decision.

<sub>This check sees that each question has an answer and that the answer names what the diff contains. It cannot see whether the answer is true. That part is for the reviewer. If the check itself is wrong, [tell its makers](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose). [KU Cards](https://github.com/vicenteopaso/ku-cards/tree/v0.1.0) 0.1.0 by Vicente Opaso, CC BY-NC 4.0.</sub>

</td></tr></table>

<!-- example:end -->

The check itself fails with one line for each open card, such as `KU-01 New dependency: The diff adds p-retry, and the answer does not name it.` Here is the [comment for a pull request that passes](./examples/passing.md).

## Set it up

**With an agent:** paste [this prompt](./templates/install-prompt.md) into Claude Code, Codex, Copilot or another coding agent, in your repository. It finds out which of the three setups below you need, asks you five things, and opens a pull request for you to review.

| Setup | For | Where the questions appear |
| --- | --- | --- |
| [**GitHub**](#github) | Code on GitHub, whatever builds it | A comment on the pull request |
| [**GitLab**](#gitlab) | GitLab CI/CD | The job log and the test report in the merge request |
| [**Any other pipeline**](#any-other-pipeline) | Jenkins, CircleCI, Azure DevOps, Bitbucket, or anything that runs a command | The job log and the test report of the tool |

### GitHub

1. Copy [`templates/.github/workflows/ku-cards.yml`](./templates/.github/workflows/ku-cards.yml) into your repository:

   ```yaml
   on:
     pull_request:
       types: [opened, edited, synchronize, reopened, labeled, unlabeled]

   permissions:
     contents: read
     pull-requests: write

   jobs:
     ku-cards:
       runs-on: ubuntu-latest
       steps:
         - uses: vicenteopaso/ku-cards-gate@v0.2.0 # better: pin the commit of the release
   ```

2. Copy [`templates/.github/ku-cards.md`](./templates/.github/ku-cards.md). It tells agents and people which cards to answer and how.
3. Point your agents to that file. The rules stay in one place:

   | Tool | File | What to add |
   | --- | --- | --- |
   | Codex | `AGENTS.md` | [two lines](./templates/AGENTS.md) |
   | GitHub Copilot | `AGENTS.md` or `.github/copilot-instructions.md` | [two lines](./templates/.github/copilot-instructions.md) |
   | Claude Code | `CLAUDE.md`, or `AGENTS.md` if you have no `CLAUDE.md` | [one import](./templates/CLAUDE.md) |

4. Optional: copy the [pull request template](./templates/.github/PULL_REQUEST_TEMPLATE.md).
5. To stop a merge, and not only show a red cross, make the check **required** in your branch rules.

Start with `mode: advise` if you want to see it work first. It comments and never fails.

### GitLab

1. Add the job from [`templates/pipelines/gitlab-ci.yml`](./templates/pipelines/gitlab-ci.yml) to your `.gitlab-ci.yml`. Its comment says what to do if your other jobs do not run in merge request pipelines.
2. Copy [`templates/pipelines/ku-cards.md`](./templates/pipelines/ku-cards.md) to `.ku-cards.md`, and point your agents to it as above.
3. To stop a merge, set `--mode block` and turn on "Pipelines must succeed".

The author answers in the description of the merge request. GitLab starts nothing when somebody edits it, so run the job again afterwards. The job reads the description with the token that GitLab gives it. You do not need to create one.

### Any other pipeline

The same steps, with the setup for [Jenkins](./templates/pipelines/Jenkinsfile), [CircleCI](./templates/pipelines/circleci-config.yml), [Azure DevOps](./templates/pipelines/azure-pipelines.yml) or [Bitbucket](./templates/pipelines/bitbucket-pipelines.yml). Here the check cannot see the description, so the answers are in a new file in each pull request. Copy the [guide for that folder](./templates/known-unknowns/README.md) to `known-unknowns/README.md`.

Anything else that has Git and Node.js 24 can run the command itself, in a clone with the whole history:

```bash
node ku-cards-gate/src/cli.mjs --number 41 --base main --report test-results
```

If your pipeline can fetch the description, save it to a file and add `--description-file <path>`. Then nobody has to write a file by hand.

Settings go into `.ku-cards.json`. The [configuration guide](./docs/CONFIGURATION.md#4-the-command-for-every-other-pipeline) has the options and the differences from GitHub. We have tested the command and the lines of each setup, but not inside every one of these tools. [Tell us](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose) how it went.

## The cards

The deck has 52 cards. A pull request sees few of them: these three every time, and one more for each thing the diff really does.

<!-- cards:start -->

| Card | Question | Asked |
| --- | --- | --- |
| KU-01 | What did you add that someone else maintains? | When the diff adds a package, or an action from another owner |
| KU-02 | What happens to the data that already exists? | When the diff adds or changes a migration, a table or a schema file |
| KU-03 | What happens when the service you now call says no? | When the diff calls a new host, or adds the client library of a known service |
| KU-04 | Which test did you silence, and what was it checking? | When the diff skips, removes or empties a test, or lets a test step fail in CI |
| KU-05 | Who can do something now that they could not do before? | When the diff widens access: workflow tokens, cloud or cluster roles, grants, code owners |
| KU-06 | What has to be set before this runs anywhere but here? | When the diff reads an environment variable or secret that was not there before |
| KU-07 | Who already calls this, and what breaks for them? | When the diff removes or changes something in an API description, a schema or the entry points of a package |
| KU-08 | What does the pipeline no longer stop? | When the diff removes or loosens a check: a CI step, a hook, a threshold, a lint rule |
| KU-09 | What did you delete, and how do you know nobody needs it? | When the diff deletes a source file or an exported name |
| KU-10 | Which failure will nobody hear about now? | When the diff catches an error and drops or only logs it, or ignores a failing command |
| KU-11 | What happens at ten times the load? | When the diff sets a timeout, retries, a batch, page or pool size, concurrency, memory or replicas |
| KU-12 | Who turns this off, and when is it deleted? | When the diff uses a feature flag that was not there before |
| KU-13 | Where does this code come from, and may you use it? | When the diff adds vendored or minified code, a licence header with another name, or code copied from a page |
| KU-14 | What did you assume and never check? | Every time |
| KU-15 | Which test would fail if you were wrong, and did you run it? | Every time |
| KU-16 | What did you add that nobody asked for? | Every time |

<!-- cards:end -->

The other 36 are never required unless you say so:

- **KU-17 to KU-26** are for the author, when they fit. An answer is shown to the reviewer. No answer is fine.
- **KU-27 to KU-39** are for the reviewer to ask the author. The comment suggests one, picked to suit the diff. Nothing checks whether it was asked or answered.
- **KU-40 to KU-52** are for a release. They appear only when your settings say [what a release is](./docs/CONFIGURATION.md#questions-before-a-release).

## What counts as an answer

Under a heading with the number of the card, in plain Markdown. Bullets, bold labels and table rows work too.

```markdown
### KU-14
I assumed the export is always UTF-8. I found nothing that promises it.
```

- **Empty, "TODO", "n/a" and the like** never count. Neither does a copy of the question or of the sample answer.
- **When the diff triggers a card, the answer has to name what the diff contains.** If the diff adds `date-fns`, the answer to KU-01 has to say `date-fns`. With several, name each. From six on, five are enough.
- **A bare "nothing"** is fine for KU-14 and KU-16, unless the diff plainly says otherwise, for example with a new comment such as `// assuming UTC`. It is never fine on a card that the diff triggered.
- **"I do not know"** is a good answer, as long as it says what is not known.

**When an answer calls for action,** such as "I did not test the refund", the comment starts with it. Change it in the pull request, open an issue, or say below the answer why it can stay:

```markdown
Follow-up: #58
```

The gate finds only some of these, by [fixed words](./docs/DETECTION.md#when-an-answer-calls-for-action). It warns and does not fail the check, unless your settings say `"followUps": "block"`.

[docs/DETECTION.md](./docs/DETECTION.md) lists exactly what is detected, what is missed, and which false alarms to expect.

## What it cannot do

The gate can prove that a question was answered and that the answer mentions what the diff contains. **It cannot prove that the answer is true.** An agent can write a convincing answer that is wrong. Judging that is the human reviewer's job, and the comment is there to make it quicker.

It also misses things. It reads the diff line by line with simple rules and prefers a missed case to a false alarm.

## Settings

None are needed. To change something, add `.github/ku-cards.json`:

```json
{
  "cards": { "KU-06": "off", "KU-27": "required" },
  "ignore": ["docs/**", "*.md"],
  "only": { "labels": ["agent"] },
  "custom": [
    { "id": "PAY-01", "title": "Payments", "question": "Who on the payments team knows about this?", "paths": ["src/payments/**"] }
  ]
}
```

This turns one card off, requires another, leaves documentation alone, checks only pull requests with the label `agent`, and adds a card for one folder. With `"shuffle": true` two of the three standing questions change from one pull request to the next. All settings are in [docs/CONFIGURATION.md](./docs/CONFIGURATION.md).

## Keep the answers

What nobody checked matters most months later, when something breaks. With `"ledger": true` the answers do not end with the pull request. The author still answers in the description. After the merge, a second workflow saves the answers as a file, such as `known-unknowns/41-order-export.md`.

- **Everyone who can read the repository can read them,** in a public one the whole world. People write differently when they know that.
- **Nobody rewrites them.** The check fails when a pull request changes, moves or deletes an older entry. A correction is a new entry.
- **Nobody copies them.** An answer of more than eight words that is already in the ledger, word for word, does not count for the next pull request.
- **They stay on your default branch.** If it takes only pull requests, the workflow opens one, and the answers of later pull requests join it until you merge it.

To set it up on GitHub, add `"ledger": true` to `.github/ku-cards.json` and copy [`ku-cards-save.yml`](./templates/.github/workflows/ku-cards-save.yml) into `.github/workflows/`. **This second workflow may write to your repository** (`contents: write` and `pull-requests: write`). It runs after the merge, and runs nothing from the pull request. The check itself keeps its two permissions.

This repository keeps [its own ledger](./known-unknowns). [All the details](./docs/CONFIGURATION.md#keep-the-answers-for-good).

## Safe to run

- **No AI, no keys, no other servers.** It calls the GitHub API of the repository it runs in, and nothing else.
- **Nothing to unpack.** Plain JavaScript modules, no runtime dependencies, no bundle. What you read in [`src/`](./src) is what runs.
- **It never runs code from the pull request.** There is no checkout, and text from the pull request never reaches a shell.
- **It treats that text as hostile.** In the comment it cannot mention people, make links, close issues or add HTML. Known kinds of secrets are masked.
- **Settings come from the base branch,** so a pull request cannot loosen its own gate.
- **No diff, no pass.** If the diff cannot be read in full, the check says "Not checked" and fails.
- **The check cannot change your code.** Its token reads the repository and writes the comment. Only the workflow that [keeps the answers](#keep-the-answers) may write files, and you add that one yourself.
- **Forks work.** Their token cannot comment, so the same text goes to the job summary. Pass or fail stays correct.

More in [SECURITY.md](./SECURITY.md).

## Related work

Others work on the same problem from other sides. This is what we found on their pages in late 2026.

- [Mainfast Evidence](https://github.com/mainfast/evidence) is the closest. It is also a GitHub Action that needs no AI reviewer, reads the description of agent pull requests and holds it against the diff. It looks for proof of claims, such as tests that are said to exist or to pass. The gate here asks for the opposite: what the author could not prove.
- [Agent Gate](https://dev.to/sjh9714/i-built-a-deterministic-ci-firewall-for-ai-generated-pull-requests-4o3c) has agents declare the scope of a pull request and the evidence it needs, then compares the changed files with that and with a policy. Use it to limit where an agent may work.
- [Assumptions](https://github.com/Teycir/Assumptions) is a skill for coding agents. The agent goes through a diff and lists what has to be true in production, with a priority for each item. It finds more than fixed rules can, and it is as reliable as the model that runs it.
- [hermes-assumption-ledger](https://github.com/itzebe/hermes-assumption-ledger) keeps track of what a Hermes agent assumes about its machine during a session, and checks those statements. Pull requests are not its subject.
- [known-unknowns](https://www.npmjs.com/package/known-unknowns) is a TypeScript library that lets an LLM application return "unknown" in place of a guess. It shares the name, not the purpose.
- [MergeShield](https://github.com/apps/mergeshield) is a hosted GitHub App that scores the risk of pull requests by agents and applies merge rules.

## Feedback and contributions

**Something does not work?** [Tell us](https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose). It is the most useful thing you can do for this project. Three kinds of report help most:

- A question that came for no reason, or one that did not come. The lines of the diff are enough to turn it into a test.
- A setup that failed, by hand or with the prompt.
- Which pipeline you use, and whether our setup for it worked. We run the GitHub one ourselves, and need you for the others.

**Want to change it?** Pull requests are welcome, from people and from agents. Good places to start are a language or tool that the [detectors](./docs/DETECTION.md) miss, and text that you had to read twice.

This project is spec-driven, after [web-app-sdd-template](https://github.com/vicenteopaso/web-app-sdd-template): what it must do is written down before it is built, and tests cite the requirement they prove. Start with [CONTRIBUTING.md](./CONTRIBUTING.md), or with [AGENTS.md](./AGENTS.md) if you are an agent. [docs/](./docs/README.md) has the map: [specs](./docs/specs/README.md), [decisions](./docs/adr/README.md), [architecture](./docs/ARCHITECTURE.md).

## Licence and credits

The code is open source under [MIT](./LICENSE). The cards in [`vendor/ku-cards/`](./vendor/ku-cards) are not: they are free to use, not to sell, under [CC BY-NC 4.0](./vendor/ku-cards/CC-BY-NC-4.0.txt) with an [additional permission](./vendor/ku-cards/ADDITIONAL-PERMISSION.md). Companies may run the gate and use the cards in their own repositories. See [LICENSE-NOTES.md](./LICENSE-NOTES.md).

Made by Vicente Opaso. The idea grew out of a comment on one of his LinkedIn posts: see the [credits of KU Cards](https://github.com/vicenteopaso/ku-cards/blob/v0.1.0/CREDITS.md).
