Install the KU Cards gate in this repository, from the first look to an open pull request.

KU Cards are short questions about what the author of a change does not know. The gate, https://github.com/vicenteopaso/ku-cards-gate, is a check for your pipeline. It reads each pull request, asks the questions that the diff calls for, and shows the answers to the reviewer. It makes no AI calls. On GitHub it is an Action that talks only to the GitHub API. In every other pipeline it is one command that reads the repository with Git. The command talks to no server, but the job clones the gate from github.com each time.

I say "pull request" for what GitLab calls a merge request.

Work through the steps in order. Talk to me in the language I use with you.

## Rules

- Work on a new branch and open a pull request. Never push to the default branch, and never merge.
- Change only what these steps name. Leave my other workflows, checks and branch rules alone.
- Copy the files of the gate as they are. Do not write them from memory. Changes that the formatter of this repository makes to them are fine.
- Never make up an answer to one of the questions, now or later. "I do not know" and "I did not check" are good answers.
- If a step fails, stop there. Tell me what you ran, what came back and what you suggest.

## 1. Look before you change anything

Find out, and tell me in a few lines:

- Which of the three setups fits? Look at the remote of the repository and at its pipeline files:

  | Setup         | When                                                                                      | Template in the gate                             |
  | ------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------ |
  | **GitHub**    | The code is on GitHub and GitHub Actions may run, also when Jenkins or CircleCI builds it | `templates/.github/workflows/ku-cards.yml`       |
  | **GitLab**    | There is a `.gitlab-ci.yml`, or the code is on GitLab                                     | `templates/pipelines/gitlab-ci.yml`              |
  | **Any other** | Jenkins, CircleCI, Azure DevOps, Bitbucket, or a tool that can run a command              | the file for that tool in `templates/pipelines/` |

- On GitHub: do the settings of the repository allow actions from other owners? `gh api repos/{owner}/{repo}/actions/permissions` shows it. If you may not read that, say so.
- On GitHub: can a check stop a merge here at all? Run `gh api repos/{owner}/{repo}/rulesets`. If it answers 403 and tells you to upgrade or to make the repository public, this is a private repository on a free plan. It has no required checks, so `block` can only show a red cross and never stop a merge. Tell me this before your first question. If it answers 403 for another reason, say that you could not find out.
- Outside GitHub and GitLab: does CI skip work when only documentation changes (`paths`, `paths-ignore`, or a script)? There the answers are files in the repository. They belong in a folder that this filter already counts as documentation, such as `docs/known-unknowns`. Otherwise a pull request that only brings such files starts the whole of CI.
- On GitLab: do the other jobs run in merge request pipelines? Look for `workflow` and `rules`. It matters in step 4.
- Which branch is the default one on the server? What is checked out here may be another branch, or an old state of it. Look with `git remote show origin`.
- Is the gate here already? Look for `ku-cards-gate` in the pipeline files. If it is, do not install it twice: compare it with these steps and suggest an update.
- Which of these files exist: `AGENTS.md`, `CLAUDE.md`, `.claude/CLAUDE.md`, `.github/copilot-instructions.md`, a pull request template, `.github/ku-cards.json` or `.ku-cards.json`? Does a `CLAUDE.md` already import `AGENTS.md`?
- On GitHub: is there a merge queue? Look for `merge_group` in the workflows.
- Is the repository public?
- Which rules does the repository have for branches, commits and pull requests? Follow them.

## 2. Ask me six things, all in one message

Give me your recommendation for each. If I say "go", use the defaults. If you cannot ask me, use them too, with one exception: in a public repository leave the ledger off, because publishing answers cannot be undone. In a pipeline other than GitHub and GitLab the answers are always files in the repository, so if it is public, stop before you push and tell me.

1. **Should it block?** Default: no. `advise` shows the questions and never fails the check. `block` fails it while a question is open. Start with the first and change later. If no check can stop a merge here (step 1), say so again.
2. **Who has to answer?** Default: either, a person or an agent. The others are `human`, so that a person has to answer, and `ai`, so that the agent that made the change has to. Single cards can differ, such as KU-05, "Who can do something now that they could not do before?", for a person and the rest for the agent. Tell me the limit: an agent that uses the account of a person is known only by the line with which it signs. Agents with an account of their own, such as a GitHub App, are always recognised. An answer from the wrong one stays visible as a draft.
3. **Keep the answers in a ledger?** Tell me plainly what it means: everyone who can read the repository can read those answers, for good. In a public repository that is the whole world. What it does depends on the setup.
   - **GitHub.** Default: yes. After each merge, a workflow attaches the answers to the merged commit as a Git note, under `refs/notes/ku-cards`. It adds no commit to a branch, opens no pull request and starts no CI. Tell me that this workflow may write to the repository: it needs `contents: write` and `pull-requests: read`, runs only after a merge, and runs nothing from the pull request. GitHub does not show them next to the commit. They are read with Git, or on GitHub at `/commits/refs/notes/ku-cards` of the repository.
   - **GitLab.** Default: no. Nothing saves the answers there yet. They stay in the merge request.
   - **Any other pipeline.** There is no choice: the check cannot read the description, so each pull request brings its answers in a file in `known-unknowns/`, and that file stays. Say so instead of asking.
4. **Shuffle the questions?** Default: no. The same three come every time, the first of them KU-14, "What did you assume and never check?". With a shuffle only KU-14 is known in advance: two others are drawn for each pull request once it is open. Tell me the cost: the first check of every pull request points to open questions, or fails in `block` mode, until somebody has answered those two. On GitHub that takes a comment, and on GitLab an edit of the description. Neither needs a new commit. In any other pipeline it takes a second push, and so another full CI run.
5. **Whose pull requests?** Offer these three, and take "all" or "every pull request" to mean (a) unless I name bots:
   - (a) People and agents, not dependency bots such as Dependabot and Renovate. This is the default.
   - (b) Everything, bots included. A bot cannot answer. Its check stays open, and in `block` mode it fails.
   - (c) Only those with a label such as `agent`.

   Outside GitHub the gate does not know the author, and only GitLab tells it the labels. Elsewhere it is everybody's. If the repository has release pull requests, from release-please, Changesets or the like, suggest skipping their label too.

6. **What should it leave alone?** Suggest paths after looking at the repository. `*` matches within one folder, `**` across folders, and a pattern without a slash matches a file name anywhere, as in `docs/**` or `*.svg`. Default: nothing.

## 3. Get the files of the gate

Clone the release into a temporary folder outside this repository:

```bash
gate="$(mktemp -d)/gate"
git -c advice.detachedHead=false clone --quiet --depth 1 --branch v0.4.0 https://github.com/vicenteopaso/ku-cards-gate "$gate"
git -C "$gate" rev-parse HEAD
echo "$gate"
```

Keep the commit and the path that the last two commands print. Your shell may forget `$gate` between calls, so write the path itself wherever this prompt says `$gate`. If the release or the repository cannot be found, stop and tell me.

## 4. Add it to the pipeline

Fetch first, then start a branch from the default branch as it is on the server, not from what is checked out here. `origin` stands for the remote that the pull request goes to, which in a clone of a fork is often `upstream`, and `main` for its default branch. Write the real names, here and in step 7:

```bash
git fetch origin
git switch --no-track -c add-ku-cards origin/main
```

If there are changes here that are not committed, leave them alone. When Git refuses to switch because of them, stop and tell me.

### On GitHub

Two workflows, each in a file of its own. Change only what is listed here.

**The check.** Copy `$gate/templates/.github/workflows/ku-cards.yml` to `.github/workflows/ku-cards.yml`:

- Pin the action to the commit, and keep the version beside it: `uses: vicenteopaso/ku-cards-gate@<the commit> # v0.4.0`. A tag can move, a commit cannot.
- If there is a merge queue, add `merge_group:` under `on:`. Otherwise a required check would wait there forever.

Keep both permissions as they are, and add no others: `contents: read` for the settings, and `pull-requests: write` for the comment with the cards. It needs no checkout and no secret. Do not put other jobs into this file, because an answer can make GitHub run it again.

**The answers.** Copy `$gate/templates/.github/workflows/ku-cards-answers.yml` to `.github/workflows/ku-cards-answers.yml`. When somebody answers in a comment, it puts the answer on its card, and runs the check again if the result has changed:

- Pin it to the same commit: `uses: vicenteopaso/ku-cards-gate/answer@<the commit> # v0.4.0`.

Its permissions are `contents: read` for the settings, `pull-requests: write` for the comment with the cards, and `actions: write` to run the check again. Add no others.

**With the ledger,** also copy `$gate/templates/.github/workflows/ku-cards-save.yml` to `.github/workflows/ku-cards-save.yml`. It keeps the answers after a merge:

- Pin it to the same commit: `uses: vicenteopaso/ku-cards-gate/save@<the commit> # v0.4.0`.
- Under `branches:`, name the default branch.

Its permissions are `contents: write` for the note, and `pull-requests: read` for the answers. Add no others, and never give `contents: write` to the other two.

### On GitLab

Add the job from `$gate/templates/pipelines/gitlab-ci.yml` to `.gitlab-ci.yml`, or create that file. Then:

- Set `KU_CARDS_GATE` to the commit from step 3, with `# v0.4.0` beside it, and `--mode` to `advise` or `block`.
- If the file has its own `stages`, give the job one of them.
- This job starts a merge request pipeline. If the other jobs run only in branch pipelines, GitLab may look at this small pipeline alone when it decides whether to merge, and a failed test would no longer stop it. Tell me, and suggest the `include` from the comment in the template. It changes when all jobs run, so add it only if I say yes.

### In any other pipeline

Use the file for the tool: `Jenkinsfile`, `circleci-config.yml`, `azure-pipelines.yml` or `bitbucket-pipelines.yml` in `$gate/templates/pipelines/`. Merge it into what is there and change nothing else. Read the comment at its top, because some tools need a setting that only I can change. Set `KU_CARDS_GATE` and `--mode` as for GitLab.

For a tool without a file, write a job that runs for pull requests, has Git and Node.js 24, and brings the whole history and the branch that the change goes into. It runs the same command and passes what the tool knows: `node "$gate/src/cli.mjs" --number 41 --base main --mode advise --report test-results`. The report is JUnit, so publish it if the tool can show test results.

## 5. Add the settings

Write `.github/ku-cards.json` with what I chose. Outside GitHub the file is `.ku-cards.json`. With all the defaults on GitHub it is:

```json
{
  "$schema": "https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/v0.4.0/schema/ku-cards.schema.json",
  "mode": "advise",
  "ledger": true
}
```

- On GitHub, `mode` belongs here and not into the workflow, so that the check and the workflow for the answers act alike. Leave it out for `block`. Outside GitHub it is the option `--mode` in the job, so leave it out here.
- Leave out `ledger` if I said no, and on GitLab. If nothing is left to set, you need no settings file. Where the answers are files, `ledger` can name another folder, as in `"ledger": "docs/known-unknowns"`. Use that folder then wherever this prompt says `known-unknowns/`. Choose it now: entries left behind in an old folder are no longer protected or compared.
- If a person or an agent has to answer, add `"answeredBy": "human"` or `"answeredBy": "ai"`. For single cards: `"answeredBy": { "default": "ai", "KU-05": "human" }`.
- For a shuffle, add `"shuffle": { "fixed": "KU-14" }`.
- For (b), add `"skip": { "authors": [] }`. For (c), add `"only": { "labels": ["agent"] }`, and create the label if it is missing.
- For release pull requests, add their label: `"skip": { "labels": ["..."] }`.
- For paths to leave alone, add `"ignore": ["docs/**"]`.

Every setting is explained in `$gate/docs/CONFIGURATION.md`. Do not add one that I did not ask for. If this repository has a part where a question of its own would help, such as payments or migrations, suggest it to me at the end. Do not add it now.

## 6. Tell people and agents how to answer

If the ledger is not in `known-unknowns/`, write its folder wherever the files you copy name `known-unknowns`. That is a change you may make to them.

- Copy `$gate/templates/.github/ku-cards.md` to `.github/ku-cards.md`. It says which questions to answer, when, how and where. Outside GitHub, copy the same file to `.ku-cards.md` instead, and use that name in the lines below.
- In any pipeline where the answers are files, copy `$gate/templates/known-unknowns/README.md` to `known-unknowns/README.md`.
- Point the agents to it in `AGENTS.md`, the one place for instructions to agents. Add to what is there and rewrite nothing:
  - `AGENTS.md` gets the text of `$gate/templates/AGENTS.md`, without its comment. If there is no `AGENTS.md` in the root, create it. Where folders have an `AGENTS.md` of their own, the one in the root is enough, unless it says that they replace it.
  - Never create a `CLAUDE.md`. Claude Code reads `AGENTS.md` by itself from version 2.1.277, but only while there is no `CLAUDE.md`. If there is one, in the root or in `.claude/`, and it does not import `AGENTS.md`, add the same text to it.
  - `.github/copilot-instructions.md`, if it exists, gets the same text too.
- The template for pull requests depends on where the answers go:
  - **Into a comment,** on GitHub: change nothing. If the template already has a section for known unknowns, take it out, because nothing in the description counts.
  - **Into the description,** on GitLab: add the section "Known unknowns" of `$gate/templates/pipelines/merge-request-template.md` to `.gitlab/merge_request_templates/Default.md`, or copy that file if there is none. With a shuffle, take the headings KU-15 and KU-16 out, because nobody knows yet whether they will be asked.
  - **Into a file,** in any other pipeline: if there is a template, add one line: "Known unknowns: in the file that this pull request adds to `known-unknowns/`."

## 7. Check your work

- The pipeline file is valid and names a full commit of 40 characters. On GitHub each workflow has exactly the permissions from step 4.
- The gate accepts the settings. With Node.js 24, this prints `ok` or says what is wrong. Outside GitHub, end it with `.ku-cards.json`:

```bash
node --input-type=module -e '
  import { readFileSync } from "node:fs";
  import { resolve } from "node:path";
  import { pathToFileURL } from "node:url";
  const [gate, file] = process.argv.slice(1);
  const load = (path) => import(pathToFileURL(resolve(gate, path)).href);
  const { parseConfig } = await load("src/domain/config.mjs");
  const { loadDeck } = await load("src/infra/deck.mjs");
  parseConfig(readFileSync(file, "utf8"), loadDeck());
  console.log("ok");
' "$gate" .github/ku-cards.json
```

- The formatters and linters of this repository pass on the new files.
- Commit the files from steps 4 to 6 and nothing else.
- `git diff --stat origin/main...HEAD`, with the names from step 4, lists only those files. If it lists others, the branch did not start from the default branch: start it again.
- Outside GitHub, try it once before you push. This shows the questions in the terminal: `node "$gate/src/cli.mjs" --number 1 --base main --mode advise`, with the name of the default branch and, if the pull request exists already, its number. The number decides which question the reviewer gets, and which are drawn. Where the tool does not say who owns the repository, a preview may ask about your own packages.

## 8. Open the pull request

Push the branch and open a pull request. If the repository has its own rules for titles and descriptions, or a template that a check enforces, follow them and put everything else inside it. Say in it what the gate does, what I chose, and which permissions it gets and why.

**On GitHub, answer the questions in one comment,** right after you have opened the pull request: `gh pr comment <number> --body-file <file>`. Not in the description, which does not count. The gate takes its settings from the branch that the change goes into, and there are none yet. So this time it blocks, there is no shuffle, and either a person or an agent may answer. It will ask KU-14, KU-15 and KU-16, KU-01 if this repository belongs to someone other than vicenteopaso, and KU-05 because the workflows get permissions to write. Use the headings from `.github/ku-cards.md`, and sign as the last line with `Answered-by:` and your name. In the answers, name `vicenteopaso/ku-cards-gate`, `vicenteopaso/ku-cards-gate/answer`, `pull-requests: write` and `actions: write`, and with the ledger also `vicenteopaso/ku-cards-gate/save` and `contents: write`. What you did not check belongs in there, for example that you did not read the source of the gate.

The workflow for the answers counts only once it is on the default branch. So on this pull request alone, run the check again yourself after the comment, when its first run has ended: `gh run rerun <id>`, with the id from `gh run list --workflow ku-cards.yml`.

**On GitLab, answer in the description. In any other pipeline, answer in a new file in `known-unknowns/`.** It will ask KU-14, KU-15 and KU-16 there. Run the command from step 7 to see whether your change calls for more.

Read your answers again before you send them. If one calls for action, do it, or say below the answer what happens with it, as `ku-cards.md` explains.

Wait for the check and read what it says. On GitHub it is called `ku-cards` and writes a comment. Elsewhere it is in the log of the job:

- **A question is open:** correct your answer. On GitHub, edit your comment or write a new one, and run the check again. On GitLab, edit the description and run the job again. With answers in a file, push.
- **It passes, and says that an answer calls for action:** deal with that answer too.
- **No check at all:** on GitHub, Actions is off, or the settings do not allow actions from other owners. Elsewhere, the tool does not start a pipeline for pull requests yet. Tell me which setting to change.
- **On GitHub no comment by the check, but a result:** the token may not write, as in a pull request from a fork. The same text is in the summary of the job.
- **"Could not start":** outside GitHub, the history or the target branch is missing in the clone. The message says which.
- **"Not checked":** read the reason in the log and tell me.

Then delete the temporary folder.

## 9. Tell me how it went

Finish with a short report:

- The link to the pull request, the result of the check, and what each file is for.
- What you could not check.
- What is left for me, in this order:
  1. Review and merge the pull request. The settings and the workflow for the answers count from then on.
  2. With the ledger on GitHub, look at the first note, which comes from this pull request: `git fetch origin refs/notes/ku-cards:refs/notes/ku-cards`, then `git log --notes=ku-cards -1` on the default branch.
  3. Watch it for some pull requests. Those that are already open need answers as well.
  4. When I trust it, turn `advise` into `block` and let the check stop a merge: on GitHub take `"mode"` out of the settings and make the check a required one in the branch rules, on GitLab turn on "Pipelines must succeed", elsewhere what the tool calls it. Without that, a failed check is only a red cross. In a private repository on GitHub Free there are no required checks: say that this needs a paid plan or a public repository, and do not offer it. Before you offer, look for what a required check would stop, and report each one: jobs that merge by themselves, such as for Dependabot; commits pushed with `[skip ci]`, which get no check on the new head, and after which no answers are kept; and bot authors that cannot answer. Offer to prepare the change, and touch the branch rules only if I say so.
- Outside GitHub: whoever can edit the pipeline file can also take the check out in the same pull request. The reviewer has to notice that.
- How to remove it: delete the workflows or the job, the settings file, the copy of `ku-cards.md` and the lines that point to it. Notes and the entries in `known-unknowns/` can stay.

If one of these steps was wrong, unclear or did not work, its makers want to know. Write a short report: the step, what you ran, what came back, and which agent you are. Leave out code, names, paths and everything else that is private in this repository. Show it to me with this link, and send it only if I say yes: https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose
