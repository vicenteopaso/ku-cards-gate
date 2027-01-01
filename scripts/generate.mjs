// Writes the files that repeat text from the cards, so that text has one source:
// the instructions for agents, the template for merge requests, and the table and the sample
// comment in the README.
//
//   node scripts/generate.mjs          write them
//   node scripts/generate.mjs --check  fail if they are out of date, or if a vendored file was edited

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { loadDeck } from "../src/infra/deck.mjs";
import { WAYS } from "../src/ui/comment.mjs";

const at = (path) => new URL(`../${path}`, import.meta.url);

/** What makes the gate ask, in one line for people. docs/DETECTION.md has the details. */
const TRIGGERS = {
  dependency: ["adds a package, or an action from another owner", "the package"],
  data: ["adds or changes a migration, a table or a schema file", "the table, a column or the file"],
  service: ["calls a new host, or adds the client library of a known service", "the host or the service"],
  test: ["skips, removes or empties a test, or lets a test step fail in CI", "the test or its file"],
  permission: [
    "widens access: workflow tokens, cloud or cluster roles, grants, code owners",
    "the permission, the role or the file",
  ],
  env: ["reads an environment variable or secret that was not there before", "the variable"],
  interface: [
    "removes or changes something in an API description, a schema or the entry points of a package",
    "the field, the path or the file",
  ],
  pipeline: [
    "removes or loosens a check: a CI step, a hook, a threshold, a lint rule",
    "the step, the setting or the file",
  ],
  deletion: ["deletes a source file or an exported name", "the name or the file"],
  swallowed: ["catches an error and drops or only logs it, or ignores a failing command", "what fails, or the file"],
  limits: ["sets a timeout, retries, a batch, page or pool size, concurrency, memory or replicas", "the setting"],
  flag: ["uses a feature flag that was not there before", "the flag"],
  borrowed: [
    "adds vendored or minified code, a licence header with another name, or code copied from a page",
    "the source or the file",
  ],
};

const heading = (c) => `### ${c.id} ${c.question}`;

/** A table with its columns padded, as formatters write it: other repositories check the copy. */
const aligned = (rows) => {
  const widths = rows[0].map((_, i) => Math.max(3, ...rows.map((row) => [...row[i]].length)));
  const line = (cells) => `| ${cells.join(" | ")} |`;
  const pad = (row) => line(row.map((cell, i) => cell + " ".repeat(widths[i] - [...cell].length)));
  return [pad(rows[0]), line(widths.map((w) => "-".repeat(w))), ...rows.slice(1).map(pad)].join("\n");
};

/** For authors, one text for every pipeline: an agent sees by itself which part is for it. */
export const instructions = (deck) => {
  const of = (kind) => deck.cards.filter((c) => c.kind === kind);
  const example = deck.cards.find((c) => c.trigger === "dependency");
  const [fixed, ...others] = of("always");
  const pile = [...others, ...of("author")];
  const always = (c) =>
    `**${c.id}** ${c.question}${c.nothing ? ' "Nothing" is allowed if it is true.' : " A sentence, also when no test covers it."}`;
  const [optional, exampleOptional] = [of("author"), of("author")[3]];
  return `# ${deck.name}: what this pull request does not know

<!-- Written by scripts/generate.mjs in ku-cards-gate. The questions are from ${deck.name} ${deck.version} by ${deck.author}, ${deck.licence.name} with an additional permission: ${deck.repository} -->

${deck.name} (short for ${deck.longName}) are questions about what the author of a change does not know. Answer them on every pull request or merge request you open or update. On GitHub you do that with a comment, elsewhere in another place: see [where the answers go](#where-the-answers-go). A check reads the answers next to the diff, and the reviewer reads them first.

## Answer this every time

- ${always(fixed)}

## Answer two more

Which two depends on \`"shuffle"\` in the settings of the check. They are in \`.github/ku-cards.json\`, or in \`.ku-cards.json\` outside GitHub. If neither file is there, or \`"shuffle"\` is \`false\` or not in it, there is no shuffle.

**Without a shuffle,** they are always these:

${others.map((c) => `- ${always(c)}`).join("\n")}

**With a shuffle,** the check draws two from ${pile[0].id} to ${pile.at(-1).id} for each pull request. Nobody knows them before it is open:

1. Open the pull request, and give the answers that you can give.
2. Read which two the check has drawn. It fails or warns until they are answered.
3. Add your answers. If one has nothing to say, write "Nothing" or "n/a", and the check draws another, once.

With a shuffle, the settings can also name another card than ${fixed.id} for every time.

## Answer these when the diff does it

${aligned([
  ["Card", "When the diff", "Question", "Name this in the answer"],
  ...of("triggered").map((c) => [`**${c.id}**`, TRIGGERS[c.trigger][0], c.question, TRIGGERS[c.trigger][1]]),
])}

If the diff contains several, name each one. From six on, five are enough.

## Answer one of these when it helps

Never required. If one of them has an honest answer that a reviewer would want to know, write it down too.

${optional.map((c) => `- **${c.id}** ${c.question}`).join("\n")}

For example, under \`### ${exampleOptional.id}\`: ${exampleOptional.good}

## How to write an answer

Use a heading with the number of the card, and write the answer under it:

\`\`\`markdown
## Known unknowns

${heading(example)}

${example.good}

Answered-by: Claude
\`\`\`

- Write what you did not check, not that everything is fine. "I do not know" is a good answer when you say what it is that you do not know.
- Never make up an answer to get past the check. The check cannot tell, but a reviewer will rely on it.
- Say what you ran and what you only read.
- Two or three sentences are enough.
- Sign as the last line with \`Answered-by:\` and your name. See [who answers](#who-answers).
- "TODO", "n/a" and text inside HTML comments do not count.
- When you push more commits, read your answers again and correct them.

## Who answers

Some repositories want a person to answer, some an agent, and some leave it open. \`"answeredBy"\` in the settings of the check says which, for all cards or for one. Without it, either may answer.

**If you are an agent:**

- Sign every time: \`Answered-by: Claude\`, with your own name. One line at the end counts for all answers above it.
- Never write \`Answered-by: human\`, also when you use the account of a person or they told you what to write.
- A card that a person has to answer is not yours to close. Leave your draft, signed with your name, and tell the person which cards wait for them.

**If you are a person,** write \`Answered-by: human\` where the check asks for a person. Elsewhere you need no line.

## Read your answers again

An answer may uncover something to do: a case that nobody tried, a test that is missing, a change that belongs elsewhere. Do not leave it at that. Before you open or update the pull request, read each answer again. When one calls for action, do one of these:

${WAYS}

The check points to answers that call for action, but it finds only some of them.

## Read what the check says, also when it passes

Read it after each push and each edit: on GitHub the comment, elsewhere the log of the job. A check that passes can still point to an answer that calls for action. Deal with it before you hand over the pull request.

## Where the answers go

- **On GitHub,** into one comment on the pull request, as soon as it is open. Not into the description: nothing there counts. With the command line: \`gh pr comment 41 --body-file answers.md\`. A few seconds later the answers are on the cards in the comment of the check, and your own comment is folded. If that changes the result, the check runs again by itself. Nothing else does. To correct an answer, write a new comment with that card, or edit yours. The newest counts. Reviewers can answer in the same way, under a heading with the number of the card.
- **On GitLab,** into the description, if the job uses \`--description-file\`, as our setup does. An edit starts nothing there: run the job again.
- **In any other pipeline,** see whether the job uses \`--description-file\`. If it does not, the check cannot see the description. Add a file such as \`known-unknowns/41-order-export.md\`. Start it with a heading that says what the change does, then write the answers as above.

## What stays in the repository

With \`"ledger"\` in the settings, answers on GitHub stay: after the merge, a workflow attaches them to the commit as a Git note. You add nothing yourself. Answers in a file are merged with the change and stay too. Their folder is \`known-unknowns\`, unless \`"ledger"\` names another.

To read what others did not know about the code you are changing, when \`git blame\` has given you a commit:

\`\`\`bash
git fetch origin refs/notes/ku-cards:refs/notes/ku-cards
git notes --ref=ku-cards show <commit>
\`\`\`

- Everyone who can read the code can read it, for years. Leave out keys, passwords and personal data.
- Never copy an answer from an older entry. The check compares them and refuses the same words.
- Never change, move or delete an entry or a note that is already there. If one turns out to be wrong, say so in an answer of yours.
`;
};

/** What every file for agents says: the rules themselves stay in one place. @param {string} where */
const pointer = (where) => `<!-- ${where} -->

## Pull requests

Before you open a pull request or push to one, open \`.github/ku-cards.md\` and follow it.
`;

/** Explains the folder of the ledger to the people who open it. */
export const ledger = (deck) => {
  const cards = [deck.cards.find((c) => c.kind === "always"), deck.cards.find((c) => c.trigger === "dependency")];
  return `# What we did not know

Each file here belongs to one change. It holds the answers that its author gave to [${deck.name}](${deck.repository}), a few questions about what they did not know, assumed or did not check. They were merged with the change, and they stay.

**On GitHub, newer answers are not in this folder.** They are attached to the commit that they are about, as [Git notes](https://git-scm.com/docs/git-notes). GitHub lists them on the page \`/commits/refs/notes/ku-cards\` of this repository. This brings them to your copy and shows them in the log:

\`\`\`bash
git fetch origin refs/notes/ku-cards:refs/notes/ku-cards
git log --notes=ku-cards
\`\`\`

- **Looking into a problem?** Find the commit with \`git blame\`, then read its note, or the file here with the number of its pull request. The cause may be written down already.
- **Adding a change?** On GitHub, answer in a comment on the pull request, and add nothing here. Only where the check cannot read your answers there, add one file with them. Write what you did not check, not that everything is fine. Leave out keys, passwords and personal data.
- **Same answer as last time?** Write it anew, for this change. A check refuses a sentence of more than eight words that is already here.
- **Found a mistake in an old entry?** Leave it as it is and say so in a new one. A check refuses changes to older entries.

An answer is what its author knew that day. Nobody has confirmed that it is true.

\`\`\`markdown
# Export orders

${cards.map((c) => `${heading(c)}\n\n${c.good}`).join("\n\n")}
\`\`\`

To read every answer to one card, run this in this folder: \`git grep -A 6 -E "^#+ ${cards[0].id}" -- .\` For the notes, put their name in place of the folder: \`git grep -A 6 -E "^#+ ${cards[0].id}" refs/notes/ku-cards\`
`;
};

/** The part of a template for merge requests that holds the answers. */
const answersPart = (deck) => {
  const of = (kind) => deck.cards.filter((c) => c.kind === kind);
  return `<!-- How to answer: .ku-cards.md. Text in comments like this one does not count. -->

${of("always")
  .map((c) => `${heading(c)}\n`)
  .join("\n")}
<!-- Copy a heading out of this comment when the diff does it:

${of("triggered")
  .map((c) => `${heading(c)}\n(${TRIGGERS[c.trigger][0]})`)
  .join("\n\n")}

-->`;
};

/** For GitLab, where the answers are in the description. On GitHub they never are. */
export const template = (deck) => `## What changed and why

## Known unknowns

${answersPart(deck)}
`;

export const table = (deck) => {
  const asked = deck.cards.filter((c) => c.kind === "triggered" || c.kind === "always");
  const rows = asked.map(
    (c) => `| ${c.id} | ${c.question} | ${c.trigger ? `When the diff ${TRIGGERS[c.trigger][0]}` : "Every time"} |`,
  );
  return ["| Card | Question | Asked |", "| --- | --- | --- |", ...rows].join("\n");
};

const between = (text, name, content) =>
  text.replace(
    new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`),
    (_, start, end) => `${start}\n\n${content.trim()}\n\n${end}`,
  );

/** The README shows the real comment, word for word, in a frame. */
const readme = (deck) => {
  const comment = readFileSync(at("examples/blocked.md"), "utf8").replace(/^<!--.*-->\n+/, "");
  const framed = `<table><tr><td>\n\n${comment.trim()}\n\n</td></tr></table>`;
  return between(between(readFileSync(at("README.md"), "utf8"), "cards", table(deck)), "example", framed);
};

const main = () => {
  const deck = loadDeck();
  const files = {
    "templates/.github/ku-cards.md": instructions(deck),
    "templates/pipelines/merge-request-template.md": template(deck),
    "templates/AGENTS.md": pointer(
      "Add this to the AGENTS.md in the root of your repository. Codex, GitHub Copilot and other agents read it. So does Claude Code from version 2.1.277, while there is no CLAUDE.md.",
    ),
    "templates/.github/copilot-instructions.md": pointer(
      "Add this to .github/copilot-instructions.md. You do not need it if you already added it to AGENTS.md.",
    ),
    "templates/known-unknowns/README.md": ledger(deck),
    // this repository uses its own gate
    "known-unknowns/README.md": ledger(deck),
    // the same text: its address is on the site and in older prompts
    "templates/pipelines/ku-cards.md": instructions(deck),
    ".github/ku-cards.md": instructions(deck),
    "README.md": readme(deck),
  };
  if (!process.argv.includes("--check")) {
    for (const [path, text] of Object.entries(files)) writeFileSync(at(path), text);
    return;
  }
  const problems = Object.entries(files)
    .filter(([path, text]) => readFileSync(at(path), "utf8") !== text)
    .map(([path]) => `${path} is out of date. Run "npm run generate".`);
  const { sha256 } = JSON.parse(readFileSync(at("vendor/ku-cards/source.json"), "utf8"));
  for (const [name, expected] of Object.entries(sha256)) {
    const actual = createHash("sha256")
      .update(readFileSync(at(`vendor/ku-cards/${name}`)))
      .digest("hex");
    if (actual !== expected) problems.push(`vendor/ku-cards/${name} was edited by hand. Run "npm run sync".`);
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
