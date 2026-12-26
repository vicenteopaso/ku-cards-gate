// Writes the files that repeat text from the cards, so that text has one source:
// the instructions for agents, the pull request template, and the table and the sample
// comment in the README.
//
//   node scripts/generate.mjs          write them
//   node scripts/generate.mjs --check  fail if they are out of date, or if a vendored file was edited

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { loadDeck } from "../src/infra/deck.mjs";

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

export const instructions = (deck) => {
  const of = (kind) => deck.cards.filter((c) => c.kind === kind);
  const example = deck.cards.find((c) => c.trigger === "dependency");
  const [optional, exampleOptional] = [of("author"), of("author")[3]];
  return `# ${deck.name}: what this pull request does not know

<!-- Written by scripts/generate.mjs in ku-cards-gate. The questions are from ${deck.name} ${deck.version} by ${deck.author}, ${deck.licence.name} with an additional permission: ${deck.repository} -->

${deck.name} (short for ${deck.longName}) are questions about what the author of a change does not know. Answer them in the description of every pull request you open or update. A check reads the answers next to the diff, and the reviewer reads them first.

## Answer these every time

${of("always")
  .map(
    (c) =>
      `- **${c.id}** ${c.question}${c.nothing ? ' "Nothing" is allowed if it is true.' : " A sentence, also when no test covers it."}`,
  )
  .join("\n")}

Some repositories shuffle these: see whether \`.github/ku-cards.json\` has \`"shuffle"\`. Then only the fixed card is known in advance, ${of("always")[0].id} unless the settings name another. Open the pull request, read which two cards the check has drawn, and answer them. If one has nothing to say, write "Nothing" or "n/a", and the check deals another one, once.

## Answer these when the diff does it

| Card | When the diff | Question | Name this in the answer |
| --- | --- | --- | --- |
${of("triggered")
  .map((c) => `| **${c.id}** | ${TRIGGERS[c.trigger][0]} | ${c.question} | ${TRIGGERS[c.trigger][1]} |`)
  .join("\n")}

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
\`\`\`

- Write what you did not check, not that everything is fine. "I do not know" is a good answer when you say what it is that you do not know.
- Never make up an answer to get past the check. The check cannot tell, but a reviewer will rely on it.
- Say what you ran and what you only read.
- Two or three sentences are enough.
- "TODO", "n/a" and text inside HTML comments do not count.
- When you push more commits, read your answers again and correct them.
`;
};

/** The part of a pull request template that holds the answers. */
const answersPart = (deck) => {
  const of = (kind) => deck.cards.filter((c) => c.kind === kind);
  return `<!-- How to answer: .github/ku-cards.md. Text in comments like this one does not count. -->

${of("always")
  .map((c) => `${heading(c)}\n`)
  .join("\n")}
<!-- Copy a heading out of this comment when the diff does it:

${of("triggered")
  .map((c) => `${heading(c)}\n(${TRIGGERS[c.trigger][0]})`)
  .join("\n\n")}

-->`;
};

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
    "templates/.github/PULL_REQUEST_TEMPLATE.md": template(deck),
    // this repository uses its own gate
    ".github/ku-cards.md": instructions(deck),
    ".github/PULL_REQUEST_TEMPLATE.md": between(
      readFileSync(at(".github/PULL_REQUEST_TEMPLATE.md"), "utf8"),
      "known-unknowns",
      answersPart(deck),
    ),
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
