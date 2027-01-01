// The parts of this repository that people copy or rely on, checked against the code.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { DEFAULTS, parseConfig } from "../../src/domain/config.mjs";
import { detectors } from "../../src/domain/detect/index.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { file } from "../support/helpers.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const all = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => relative(root, join(e.parentPath, e.name)))
  .filter((f) => !/^(\.git|node_modules|coverage)\//.test(f));
const deck = loadDeck();
const pkg = JSON.parse(read("package.json"));
const statuses = (files, body) => {
  const { answered, open } = judge({ deck, config: parseConfig(null, deck), files, body, number: 1 });
  return Object.fromEntries([...answered, ...open].map((r) => [r.card.id, r.status]));
};

test("REQ-0001-05: the pull request template, left as it is, answers nothing", () => {
  const dep = file("package.json", ` "dependencies": {\n+    "date-fns": "4"\n }`);
  assert.deepEqual(statuses([dep], read("templates/pipelines/merge-request-template.md")), {
    "KU-01": "missing",
    "KU-14": "missing",
    "KU-15": "missing",
    "KU-16": "missing",
  });
});

test("REQ-0003-04: an agent that copies the sample answer from the instructions does not pass", () => {
  const sample = /```markdown\n([\s\S]*?)```/.exec(read("templates/.github/ku-cards.md"))[1];
  const dep = file("package.json", ` "dependencies": {\n+    "date-fns": "4"\n }`);
  assert.equal(statuses([dep], sample)["KU-01"], "copied");
});

test("REQ-0003-01: there is a detector for each trigger in the deck, and none without a card", () => {
  assert.deepEqual(
    deck.cards
      .map((c) => c.trigger)
      .filter(Boolean)
      .sort(),
    Object.keys(detectors).sort(),
  );
});

test("REQ-0005-07: the schema knows the same settings as the code, and the sample settings in the docs are valid", () => {
  const { properties } = JSON.parse(read("schema/ku-cards.schema.json"));
  assert.deepEqual(
    Object.keys(properties)
      .filter((k) => k !== "$schema")
      .sort(),
    Object.keys(DEFAULTS).sort(),
  );
  let samples = 0;
  for (const path of ["README.md", "docs/CONFIGURATION.md"]) {
    for (const [, json] of read(path).matchAll(/```json\n([\s\S]*?)```/g)) {
      parseConfig(json, deck);
      samples += 1;
    }
  }
  assert.ok(samples >= 4);
});

test("REQ-0006-09: the code imports Node modules and its own files, nothing else", () => {
  for (const kind of ["dependencies", "optionalDependencies", "peerDependencies"]) assert.equal(pkg[kind], undefined);
  for (const path of all.filter((f) => f.startsWith("src/"))) {
    for (const [, direct, typed] of read(path).matchAll(/^import [^"]*"([^"]+)";$|\bimport\("([^"]+)"\)/gm)) {
      const from = direct ?? typed;
      assert.ok(from.startsWith(".") || builtinModules.includes(from.replace(/^node:/, "")), `${path}: ${from}`);
    }
    assert.doesNotMatch(read(path), /\beval\(|new Function/, path);
  }
});

/** An entry point and every module that it brings along. */
const loadedBy = (path, loaded = new Set()) => {
  if (loaded.has(path)) return loaded;
  loaded.add(path);
  for (const [, from] of read(path).matchAll(/^import [^"]*"(\.[^"]+)";$/gm))
    loadedBy(join(dirname(path), from), loaded);
  return loaded;
};

test("REQ-0006-09, REQ-0010-03: the action starts no process, and the command starts only git", () => {
  const starters = all.filter((f) => f.startsWith("src/") && /child_process/.test(read(f)));
  assert.deepEqual(starters, ["src/infra/git.mjs"]);
  const git = read("src/infra/git.mjs");
  assert.match(git, /^import \{ execFile \} from "node:child_process";$/m);
  assert.deepEqual(
    [...git.matchAll(/\bexecFile\(\s*([^,]+),/g)].map((m) => m[1]),
    ['"git"'],
  );
  assert.doesNotMatch(git, /shell\s*:|"(?:fetch|push|pull|clone|config|checkout|remote)"/);

  for (const entry of ["src/main.mjs", "src/answer.mjs", "src/save.mjs"])
    assert.equal(loadedBy(entry).has("src/infra/git.mjs"), false);
});

test("REQ-0006-10, REQ-0013-06: each entry point loads only what it may do", () => {
  const entries = ["main", "answer", "save", "cli"];
  const loading = (module) => entries.filter((e) => loadedBy(`src/${e}.mjs`).has(`src/infra/${module}.mjs`));
  assert.deepEqual(loading("store"), ["save"], "what writes to the repository");
  assert.deepEqual(loading("runs"), ["answer"], "what starts a check again");
});

test("REQ-0006-10: the workflows for users need no checkout and only these permissions", () => {
  for (const [name, permissions] of [
    ["ku-cards.yml", ["contents: read", "pull-requests: write"]],
    ["ku-cards-answers.yml", ["contents: read", "pull-requests: write", "actions: write"]],
    ["ku-cards-save.yml", ["contents: write", "pull-requests: read"]],
  ]) {
    const workflow = read(`templates/.github/workflows/${name}`);
    const [, block] = /^ *permissions:\n((?: +[\w-]+: (?:read|write).*\n)+)/m.exec(workflow);
    assert.deepEqual(
      [...block.matchAll(/^ +([\w-]+): (\w+)/gm)].map((m) => `${m[1]}: ${m[2]}`),
      permissions,
    );
    assert.doesNotMatch(workflow, /uses: actions\/checkout|pull_request_target|^\s*(?:- )?run:/m);
  }
});

test("REQ-0006-10, REQ-0013-01: the workflow for answers starts with a comment, and has its rights in one job", () => {
  for (const path of ["templates/.github/workflows/ku-cards-answers.yml", ".github/workflows/ku-cards-answers.yml"]) {
    const workflow = read(path);
    const [, events] = /^on:\n([\s\S]*?)\n(?=\S)/m.exec(workflow);
    assert.match(events, /^ {2}issue_comment:\n {4}types: \[created, edited, deleted\]\s*$/);
    assert.match(workflow, /^permissions:(?: \{\}|\n {2}contents: read)\n\n/m);
    assert.match(workflow, /github\.event\.issue\.pull_request && \(/);
    // text from a comment is compared, and never put anywhere else
    for (const line of workflow.split("\n").filter((l) => /comment\.body|body\.from/.test(l)))
      assert.match(line, /^\s+contains\(github\.event\.[\w.]+, 'KU-'\)(?: \|\||\))$/);
    assert.doesNotMatch(workflow, /^\s*(?:- )?run:|refs\/pull|head\.(?:sha|ref)/m);
  }
});

test("REQ-0006-10, REQ-0008-13: answers are saved after a merge only, and no run waits for another", () => {
  for (const path of ["templates/.github/workflows/ku-cards-save.yml", ".github/workflows/ku-cards-save.yml"]) {
    const workflow = read(path);
    const [, events] = /^on:\n([\s\S]*?)\n(?=\S)/m.exec(workflow);
    assert.deepEqual(
      [...events.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]),
      ["push", "workflow_dispatch"],
    );
    assert.doesNotMatch(workflow, /^\s*concurrency:/m);
  }
});

test("no import goes round in a circle", () => {
  const imports = new Map(
    all
      .filter((f) => f.startsWith("src/"))
      .map((f) => [f, [...read(f).matchAll(/^import [^"]*"(\.[^"]+)";$/gm)].map((m) => join(dirname(f), m[1]))]),
  );
  const visit = (file, trail) => {
    assert.ok(!trail.includes(file), [...trail, file].join(" -> "));
    for (const next of imports.get(file) ?? []) visit(next, [...trail, file]);
  };
  for (const file of imports.keys()) visit(file, []);
});

test("every requirement has a test, and no test cites one that does not exist", () => {
  const ids = (text) => new Set(text.match(/\bREQ-\d{4}-\d{2}\b/g) ?? []);
  const specs = all.filter((f) => /^docs\/specs\/\d{4}-[^/]+\/spec\.md$/.test(f));
  const written = new Set(specs.flatMap((f) => [...read(f).matchAll(/^- (REQ-\d{4}-\d{2}): /gm)].map((m) => m[1])));
  const cited = ids(
    all
      .filter((f) => /^test\/.*\.test\.mjs$/.test(f))
      .map((f) => [...read(f).matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]).join("\n"))
      .join("\n"),
  );
  assert.ok(written.size > 40);
  assert.deepEqual(
    [...written].filter((id) => !cited.has(id)),
    [],
    "without a test",
  );
  assert.deepEqual(
    [...cited].filter((id) => !written.has(id)),
    [],
    "without a requirement",
  );
});

test("versions agree, and actions from elsewhere are pinned to a commit", () => {
  assert.match(read("CHANGELOG.md"), new RegExp(`## \\[${pkg.version.replaceAll(".", "\\.")}\\]`));
  for (const path of ["README.md", ...all.filter((f) => f.startsWith("templates/"))]) {
    for (const [, v] of read(path).matchAll(/ku-cards-gate(?:\/\w+)?@v([\d.]+)/g)) assert.equal(v, pkg.version, path);
  }
  for (const path of all.filter((f) => f.startsWith(".github/workflows/"))) {
    for (const [, uses] of read(path).matchAll(/uses:\s*(\S+)/g)) assert.match(uses, /^\.\/|@[0-9a-f]{40}$/, path);
  }
});

test("the vendored cards carry their own licence", () => {
  assert.equal(deck.licence.id, "CC-BY-NC-4.0");
  for (const f of ["CC-BY-NC-4.0.txt", "ADDITIONAL-PERMISSION.md", "README.md", "source.json"])
    assert.ok(all.includes(`vendor/ku-cards/${f}`), f);
  assert.doesNotMatch(read("LICENSE"), /KU Cards/);
  assert.match(read("README.md"), /free to use, not to sell/);
});
