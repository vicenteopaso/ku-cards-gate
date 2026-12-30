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
  const { ledger, shuffle } = parseConfig(settings, deck);
  assert.equal(ledger, "known-unknowns");
  assert.equal(shuffle, null); // with a ledger a shuffle costs a second push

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
  const files = [".github/workflows/ku-cards.yml", ".github/ku-cards.md", "known-unknowns/README.md", "AGENTS.md"].map(
    lines,
  );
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
  const told = prompt.match(/from the start\.\*\* It will ask ([^\n]*?) too\./)[1].match(/KU-\d\d/g);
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
  const workflow = read("templates/.github/workflows/ku-cards.yml");
  const granted = workflow.match(/^permissions:\n((?: {2}.*\n)+)/m)[1].match(/[\w-]+: (?:read|write)/g);
  for (const permission of granted) assert.ok(prompt.includes(`\`${permission}\``), permission);
  assert.match(workflow, /^ {2}ku-cards:$/m); // the name of the check
});

test("REQ-0009-05: it asks for a report when something failed, and sends none without a yes", () => {
  const report = prompt.split("\n").find((line) => line.includes("Write a short report"));
  assert.ok(report?.includes(REPORT_URL));
  assert.match(report, /Leave out code, names, paths/);
  assert.match(report, /send it only if I say yes/);
});
