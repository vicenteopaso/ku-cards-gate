Install the KU Cards gate in this repository, from the first look to an open pull request.

KU Cards are short questions about what the author of a change does not know. The gate is a GitHub Action, https://github.com/vicenteopaso/ku-cards-gate. It reads each pull request, asks the questions that the diff calls for, and shows the answers to the reviewer. It makes no AI calls and talks only to the GitHub API.

Work through the steps in order. Talk to me in the language I use with you.

## Rules

- Work on a new branch and open a pull request. Never push to the default branch, and never merge.
- Change only what these steps name. Leave my other workflows, checks and branch rules alone.
- Copy the files of the gate as they are. Do not write them from memory.
- Never make up an answer to one of the questions, now or later. "I do not know" and "I did not check" are good answers.
- If a step fails, stop there. Tell me what you ran, what came back and what you suggest.

## 1. Look before you change anything

Find out, and tell me in a few lines:

- Is this repository on GitHub, and may GitHub Actions run in it? The gate works nowhere else yet. If it cannot run here, stop, and offer to report which tool this repository uses, as in step 9. Do its settings allow actions from other owners? You may not be able to see that. If so, say it.
- Which branch is the default one?
- Is the gate here already? Look for `ku-cards-gate` in `.github/workflows/`. If it is, do not install it twice: compare it with these steps and suggest an update.
- Which of these files exist: `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, a pull request template, `.github/ku-cards.json`? Does `CLAUDE.md` already import `AGENTS.md`?
- Is there a merge queue? Look for `merge_group` in the workflows.
- Is the repository public?
- Which rules does the repository have for branches, commits and pull requests? Follow them.

## 2. Ask me five things, all in one message

Give me your recommendation for each. If I say "go", or if you cannot ask me, use the defaults.

1. **Should it block?** Default: no. `advise` comments and never fails the check. `block` fails it while a question is open. Start with the first and change later.
2. **Keep the answers in a ledger?** Default: yes. Each pull request then adds a small file with its answers to `known-unknowns/`, and that file stays on the default branch. Tell me plainly that everyone who can read the repository can read those answers, for good. In a public repository that is the whole world.
3. **Shuffle the questions?** Default: yes. One question comes every time, KU-14, "What did you assume and never check?". Two others are drawn for each pull request, which are known only once it is open. Without the shuffle, the same three come every time.
4. **Whose pull requests?** Default: everybody's, except Dependabot's and Renovate's. The other choice is only those with a label such as `agent`.
5. **What should it leave alone?** Suggest paths after looking at the repository, such as `docs/**`. Default: nothing.

## 3. Get the files of the gate

Clone the release into a temporary folder outside this repository:

```bash
gate="$(mktemp -d)/gate"
git clone --quiet --depth 1 --branch v0.1.0 https://github.com/vicenteopaso/ku-cards-gate "$gate"
git -C "$gate" rev-parse HEAD
```

Keep the commit that the last command prints. You need it in the next step. If the release or the repository cannot be found, stop and tell me.

## 4. Add the workflow

Create a branch such as `add-ku-cards`. Copy `$gate/templates/.github/workflows/ku-cards.yml` to `.github/workflows/ku-cards.yml`, then change only this:

- Pin the action to the commit, and keep the version beside it: `uses: vicenteopaso/ku-cards-gate@<the commit> # v0.1.0`. A tag can move, a commit cannot.
- Set `mode` to `advise` or `block`, as I chose.
- If there is a merge queue, add `merge_group:` under `on:`. Otherwise a required check would wait there forever.

Keep both permissions as they are, and add no others: `contents: read` for the settings, and `pull-requests: write` for the comment. It needs no checkout and no secret.

## 5. Add the settings

Write `.github/ku-cards.json` with what I chose. With all the defaults it is:

```json
{
  "$schema": "https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/v0.1.0/schema/ku-cards.schema.json",
  "ledger": true,
  "shuffle": { "fixed": "KU-14" }
}
```

- Leave out `ledger` or `shuffle` if I said no.
- For labelled pull requests only, add `"only": { "labels": ["agent"] }`, and create the label if it is missing.
- For paths to leave alone, add `"ignore": ["docs/**"]`.

Every setting is explained in `$gate/docs/CONFIGURATION.md`. Do not add one that I did not ask for. If this repository has a part where a question of its own would help, such as payments or migrations, suggest it to me at the end. Do not add it now.

## 6. Tell people and agents how to answer

- Copy `$gate/templates/.github/ku-cards.md` to `.github/ku-cards.md`. It says which questions to answer, when and how.
- With the ledger, copy `$gate/templates/known-unknowns/README.md` to `known-unknowns/README.md`.
- Point the agents to it, in the files they already read. Add to what is there and rewrite nothing:
  - `AGENTS.md` gets the text of `$gate/templates/AGENTS.md`, without its comment. Create the file if the repository has none of these files.
  - `CLAUDE.md` gets the line `@.github/ku-cards.md`, unless it already imports `AGENTS.md`.
  - `.github/copilot-instructions.md`, if it exists, gets the same text as `AGENTS.md`.
- The pull request template depends on the ledger:
  - With it, the answers do not go into the description. If there is a template, add one line: "Known unknowns: in the file that this pull request adds to `known-unknowns/`."
  - Without it, add the section "Known unknowns" of `$gate/templates/.github/PULL_REQUEST_TEMPLATE.md` to the template, or copy that file if there is none.

## 7. Check your work

- The workflow is valid YAML, has exactly those two permissions and names a full commit of 40 characters.
- The gate accepts the settings. With Node.js 20 or newer, this prints `ok` or says what is wrong:

```bash
node --input-type=module -e '
  import { readFileSync } from "node:fs";
  const [gate, file] = process.argv.slice(1);
  const { parseConfig } = await import(`${gate}/src/domain/config.mjs`);
  const { loadDeck } = await import(`${gate}/src/infra/deck.mjs`);
  parseConfig(readFileSync(file, "utf8"), loadDeck());
  console.log("ok");
' "$gate" .github/ku-cards.json
```

- `git status` lists only the files from steps 4 to 6.
- The formatters and linters of this repository pass on the new files.

Then delete the temporary folder.

## 8. Open the pull request

Commit, push the branch and open a pull request. Say in it what the gate does, what I chose, and which permissions it gets and why.

**Answer the questions in the description this once, also with the ledger.** The gate takes its settings from the default branch, and there are none yet. It will ask KU-14, KU-15 and KU-16, KU-01 because you add an action from another owner, and KU-05 because the workflow may write to pull requests. Use the headings from `.github/ku-cards.md`, and name `vicenteopaso/ku-cards-gate` and `pull-requests: write` in the answers. What you did not check belongs in there, for example that you did not read the source of the gate.

Wait for the check called `ku-cards` and read its comment:

- **A question is open:** correct your answer. The check runs again by itself.
- **No check at all:** GitHub Actions is off, or the settings do not allow actions from other owners. Tell me which setting to change.
- **No comment, but a result:** the token may not write, as in a pull request from a fork. The same text is in the summary of the job.
- **"Not checked":** read the reason in the log and tell me.

## 9. Tell me how it went

Finish with a short report:

- The link to the pull request, the result of the check, and what each file is for.
- What you could not check.
- What is left for me, in this order:
  1. Review and merge the pull request. The settings count from then on.
  2. Watch it for some pull requests. Those that are already open need an answer as well, in a new file if I chose the ledger.
  3. When I trust it, set `mode: block` and make the check `ku-cards` required in the branch rules. Without that, a failed check is only a red cross. Offer to prepare the change, and touch the branch rules only if I say so.
- How to remove it: delete the workflow, `.github/ku-cards.json`, `.github/ku-cards.md` and the lines that point to it. The entries in `known-unknowns/` can stay.

If one of these steps was wrong, unclear or did not work, its makers want to know. Write a short report: the step, what you ran, what came back, and which agent you are. Leave out code, names, paths and everything else that is private in this repository. Show it to me with this link, and send it only if I say yes: https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose
