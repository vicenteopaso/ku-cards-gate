// The prompt tells an agent what to copy and what to expect. These tests fail when the
// repository changes and the prompt does not.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { parseConfig } from "../../src/domain/config.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { REPORT_URL } from "../../src/domain/text.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { file } from "../support/helpers.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const prompt = read("templates/install-prompt.md");
const block = (language) =>
  prompt
    .match(new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\`\`\``, "g"))
    .map((b) => b.split("\n").slice(1, -1).join("\n"));
const deck = loadDeck();

test("REQ-0009-01: every file of the gate that the prompt names is there", () => {
  const named = [...prompt.matchAll(/\$gate\/([\w./-]+\w)/g)].map((m) => m[1]);
  assert.ok(named.length >= 6);
  for (const path of named) assert.ok(existsSync(join(root, path)), path);
});

test("REQ-0009-01: it installs the version of this repository", () => {
  const { version } = JSON.parse(read("package.json"));
  const versions = [...prompt.matchAll(/\bv(\d+\.\d+\.\d+)\b/g)].map((m) => m[1]);
  assert.ok(versions.length >= 3);
  assert.deepEqual([...new Set(versions)], [version]);
});

test("REQ-0009-02: its settings are valid, and its own command says so", () => {
  const [settings] = block("json");
  const { ledger, shuffle, mode, answeredBy } = parseConfig(settings, deck);
  assert.equal(ledger, "known-unknowns");
  assert.equal(mode, "advise");
  assert.deepEqual(answeredBy, { all: "either", cards: {} });
  assert.equal(shuffle, null); // a shuffle makes the first check of every pull request fail

  const dir = mkdtempSync(join(tmpdir(), "ku-prompt-"));
  try {
    const script = block("bash").find((b) => b.startsWith("node "));
    const run = (text) => {
      writeFileSync(join(dir, "s.json"), text);
      const command = script.replace('"$gate" .github/ku-cards.json', '"$1" "$2"');
      return execFileSync("bash", ["-c", command, "bash", root, join(dir, "s.json")], {
        encoding: "utf8",
        stdio: "pipe",
      });
    };
    assert.equal(run(settings), "ok\n");
    assert.throws(() => run('{ "ledgr": true }'), /ledgr/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("REQ-0009-03: it announces the questions that the installing pull request really gets", () => {
  const lines = (path) => file(path, read(`templates/${path}`).trimEnd().replace(/^/gm, "+"), { status: "added" });
  const files = [
    ".github/workflows/ku-cards.yml",
    ".github/workflows/ku-cards-answers.yml",
    ".github/workflows/ku-cards-save.yml",
    ".github/ku-cards.md",
    "AGENTS.md",
  ].map(lines);
  files.push(file(".github/ku-cards.json", block("json")[0].replace(/^/gm, "+"), { status: "added" }));
  const { open } = judge({
    deck,
    config: parseConfig(null, deck),
    files,
    body: "",
    number: 1,
    context: { owner: "acme" },
  });
  const told = prompt.match(/It will ask ([^\n]*?)Use the headings/)[1].match(/KU-\d\d/g);
  assert.deepEqual(open.map((r) => r.card.id).sort(), told.sort());
  for (const name of open.flatMap((r) => r.findings.map((f) => f.name)))
    assert.ok(prompt.includes(`\`${name}\``), name);
});

test("REQ-0009-03: outside GitHub it announces the right questions too", () => {
  const told = prompt.match(/It will ask ([^\n]*?) there\./)[1].match(/KU-\d\d/g);
  for (const [template, path] of [
    ["gitlab-ci.yml", ".gitlab-ci.yml"],
    ["Jenkinsfile", "Jenkinsfile"],
    ["circleci-config.yml", ".circleci/config.yml"],
    ["azure-pipelines.yml", "ku-cards.azure-pipelines.yml"],
    ["bitbucket-pipelines.yml", "bitbucket-pipelines.yml"],
  ]) {
    assert.ok(prompt.includes(template), template);
    const patch = read(`templates/pipelines/${template}`).trimEnd().replace(/^/gm, "+");
    const { open } = judge({
      deck,
      config: parseConfig(null, deck),
      files: [file(path, patch, { status: "added" })],
      body: "",
      number: 1,
      context: { owner: "acme" },
    });
    assert.deepEqual(open.map((r) => r.card.id).sort(), told, template);
  }
});

test("REQ-0009-04: it asks for a branch and a pull request, and for no more permissions than the workflow has", () => {
  assert.match(prompt, /Never push to the default branch, and never merge/);
  assert.match(prompt, /Never make up an answer/);
  const granted = (name) =>
    read(`templates/.github/workflows/${name}.yml`)
      .match(/^ *permissions:\n((?: +[\w-]+: (?:read|write).*\n)+)/m)[1]
      .match(/[\w-]+: (?:read|write)/g);
  const [, check, answering, saving] = prompt
    .match(/### On GitHub\n([\s\S]*?)### On GitLab/)[1]
    .split(/\*\*(?:The check\.|The answers\.|With the ledger,)\*\*/);
  const named = (part) => [...part.matchAll(/`([\w-]+: (?:read|write))` (?:for|to)/g)].map((m) => m[1]);
  assert.deepEqual(named(check), granted("ku-cards"));
  assert.deepEqual(named(answering), granted("ku-cards-answers"));
  assert.deepEqual(named(saving).slice(0, 2), granted("ku-cards-save"));
  // the owner knows before the choice
  const question = prompt.match(/^3\. \*\*Keep the answers[\s\S]*?^4\. /m)[0];
  for (const permission of granted("ku-cards-save")) assert.ok(question.includes(`\`${permission}\``), permission);
  assert.match(read("templates/.github/workflows/ku-cards.yml"), /^ {2}ku-cards:$/m); // the name of the check
});

test("REQ-0009-05: it asks for a report when something failed, and sends none without a yes", () => {
  const report = prompt.split("\n").find((line) => line.includes("Write a short report"));
  assert.ok(report?.includes(REPORT_URL));
  assert.match(report, /Leave out code, names, paths/);
  assert.match(report, /send it only if I say yes/);
});

test("REQ-0009-06: its branch starts from the default branch on the server, and holds only the new files", () => {
  const dir = mkdtempSync(join(tmpdir(), "ku-branch-"));
  // no settings of whoever runs this, such as hooks or signatures
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
  const sh = (command, where = "here") =>
    execFileSync("bash", ["-ec", command], { cwd: join(dir, where), env, encoding: "utf8", stdio: "pipe" });
  const add = (name) =>
    `echo x > ${name} && git add . && git -c user.name=a -c user.email=a@example.com commit --quiet -m "add ${name}"`;
  try {
    sh(`git init --quiet --initial-branch=main server && cd server && ${add("first.txt")}`, ".");
    sh("git clone --quiet server here", ".");
    sh(`git switch --quiet -c old && ${add("old.txt")}`);
    sh(add("new.txt"), "server"); // somebody else merged this

    sh(block("bash").find((b) => b.startsWith("git fetch")));
    sh(add("gate.txt"));
    const [look] = prompt.match(/git diff --stat [^`]*/);
    const listed = sh(look);
    assert.match(listed, /gate\.txt/);
    assert.doesNotMatch(listed, /old\.txt|new\.txt/);
    assert.equal(sh("git rev-parse HEAD~1"), sh("git rev-parse main", "server"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("REQ-0009-07: agents find the rules through AGENTS.md, and nobody gets a new CLAUDE.md", () => {
  assert.match(prompt, /Never create a `CLAUDE\.md`/);
  assert.match(prompt, /it does not import `AGENTS\.md`, add the same text to it/);
  assert.ok(!existsSync(join(root, "templates/CLAUDE.md")));
  const text = (path) => read(path).replace(/^<!--.*-->\n+/, "");
  assert.match(text("templates/AGENTS.md"), /open `\.github\/ku-cards\.md` and follow it/);
  assert.equal(text("templates/.github/copilot-instructions.md"), text("templates/AGENTS.md"));
});

test("REQ-0009-08: it says early when no check can stop a merge", () => {
  const [look, ask] = prompt.split("## 2. Ask me six things");
  assert.match(look, /repos\/\{owner\}\/\{repo\}\/rulesets/);
  assert.match(look, /403[^\n]*never stop a merge\. Tell me this before your first question/);
  assert.match(ask, /If no check can stop a merge here \(step 1\), say so again/);
});

test("REQ-0009-09: there is one text for authors, and it promises no question that a shuffle may not ask", () => {
  const text = read("templates/.github/ku-cards.md");
  assert.equal(read("templates/pipelines/ku-cards.md"), text);
  const part = (title) => text.split(`## ${title}\n`)[1].split("\n## ")[0];
  assert.deepEqual(part("Answer this every time").match(/KU-\d\d/g), ["KU-14"]);
  assert.match(part("Answer two more"), /\*\*With a shuffle,\*\* the check draws two from KU-15 to KU-26/);
  assert.match(part("Read what the check says, also when it passes"), /on GitHub the comment, elsewhere the log/);
  assert.match(
    part("Where the answers go"),
    /On GitHub[^\n]*one comment[^\n]*Not into the description[\s\S]*On GitLab[^\n]*run the job again/,
  );
  assert.match(part("Who answers"), /Never write `Answered-by: human`/);
  assert.match(part("What stays in the repository"), /for years\. Leave out keys, passwords and personal data/);
});
