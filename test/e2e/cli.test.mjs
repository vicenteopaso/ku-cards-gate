// The command, in its own process, in real Git repositories.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { repository } from "../support/repository.mjs";

const MANIFEST = '{\n  "dependencies": {\n    "react": "^19.0.0"\n  }\n}\n';
const WITH_DEP = '{\n  "dependencies": {\n    "date-fns": "^4.1.0",\n    "react": "^19.0.0"\n  }\n}\n';
const ANSWERS =
  "# Export\n\n### KU-14\nThat the names in our export never contain a comma.\n\n### KU-15\n`adds tax` would fail. I ran it.\n\n### KU-16\nNothing.\n";
const NAMED = `${ANSWERS}\n### KU-01\nAdded \`date-fns\`. I did not check its licence.\n`;
const ENTRY = "known-unknowns/41-export.md";
const BY_HAND = ["--number", "41", "--base", "main"];

/** @param {(repo: ReturnType<typeof repository>) => void} use */
const within = (before, use) => {
  const repo = repository(before);
  try {
    use(repo);
  } finally {
    repo.remove();
  }
};

test("REQ-0010-01, REQ-0010-05: answers in the ledger pass, and the log says so", () => {
  within({ "package.json": MANIFEST }, (repo) => {
    repo.commit({ "package.json": WITH_DEP, [ENTRY]: NAMED });
    const r = repo.check();
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /All 4 questions are answered/);
    assert.match(r.out, /cannot see whether the answer is true/);
  });
});

test("REQ-0010-01, REQ-0010-05: open questions fail, with the question, the reason and what to do", () => {
  within({ "package.json": MANIFEST }, (repo) => {
    repo.commit({ "package.json": WITH_DEP });
    const r = repo.check();
    assert.equal(r.code, 1);
    assert.match(r.out, /0 of 4 questions answered\. Still open: KU-01, KU-14, KU-15 and KU-16/);
    assert.match(r.out, /KU-01 What did you add that someone else maintains\?\n {2}The diff adds date-fns/);
    assert.match(r.out, /add a file such as known-unknowns\/41-short-name\.md/);
    assert.match(r.out, /issues\/new\/choose/);
    const soft = repo.check([...BY_HAND, "--mode", "advise"]);
    assert.equal(soft.code, 0);
    assert.match(soft.out, /It only advises/);
  });
});

test("REQ-0010-06: the reports are a JUnit file and the text of the comment", () => {
  within({ "package.json": MANIFEST }, (repo) => {
    repo.commit({ "package.json": WITH_DEP, [ENTRY]: ANSWERS });
    assert.equal(repo.check([...BY_HAND, "--report", "test-results"]).code, 1);
    const xml = repo.read("test-results/ku-cards.xml");
    assert.match(xml, /tests="4" failures="1" errors="0" skipped="0"/);
    assert.match(xml, /name="KU-01 What did you add that someone else maintains\?"><failure message="The diff adds/);
    assert.match(xml, /<system-out>That the names in our export never contain a comma\.<\/system-out>/);
    assert.match(repo.read("test-results/ku-cards.md"), /## Known unknowns for this PR/);
  });
});

test("REQ-0010-02: it runs without options where the pipeline says enough", () => {
  within({ "a.txt": "a\n" }, (repo) => {
    repo.commit({ "b.txt": "b\n", [ENTRY]: ANSWERS });
    const env = { CI_MERGE_REQUEST_IID: "41", CI_MERGE_REQUEST_TARGET_BRANCH_NAME: "main" };
    const r = repo.check([], env);
    assert.equal(r.code, 0, r.out + r.err);
    const nothing = repo.check([]);
    assert.equal(nothing.code, 1);
    assert.match(nothing.out, /could not start: the number of the pull request is unknown/);
  });
});

test("REQ-0010-03: a clone without the history or the branch is an error, never a pass", () => {
  within({ "a.txt": "a\n" }, (repo) => {
    repo.commit({ "b.txt": "b\n", [ENTRY]: ANSWERS });
    const copy = mkdtempSync(join(tmpdir(), "ku-shallow-"));
    try {
      repo.git("clone", "-q", "--depth", "1", "--branch", "change", `file://${repo.root}`, join(copy, "shallow"));
      repo.git("clone", "-q", "--single-branch", "--branch", "change", `file://${repo.root}`, join(copy, "single"));
      const shallow = repo.check([...BY_HAND, "--mode", "advise"], {}, join(copy, "shallow"));
      assert.equal(shallow.code, 1);
      assert.match(shallow.out, /only a part of the history/);
      const single = repo.check(BY_HAND, {}, join(copy, "single"));
      assert.equal(single.code, 1);
      assert.match(single.out, /does not have the branch main/);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });
});

test("REQ-0010-03: only what the change itself does counts, also when main has moved on", () => {
  within({ "package.json": MANIFEST }, (repo) => {
    repo.commit({ "b.txt": "b\n", [ENTRY]: ANSWERS });
    repo.git("checkout", "-q", "main");
    repo.commit({ "package.json": WITH_DEP });
    repo.git("checkout", "-q", "change");
    assert.equal(repo.check().code, 0);
    repo.git("merge", "-q", "--no-edit", "main"); // some pipelines check the merged result
    assert.equal(repo.check().code, 0);
  });
});

test("REQ-0010-04: the settings and the ledger come from the base branch", () => {
  within({ "package.json": MANIFEST, ".ku-cards.json": '{ "cards": { "KU-15": "off" } }' }, (repo) => {
    repo.commit({ "b.txt": "b\n", ".ku-cards.json": '{ "cards": { "KU-14": "off", "KU-16": "off" } }' });
    const r = repo.check();
    assert.equal(r.code, 1);
    assert.match(r.out, /Still open: KU-14 and KU-16/);
    assert.match(r.out, /Note: this pull request changes the settings/);
  });
  within({ "a.txt": "a\n", "known-unknowns/7-older.md": ANSWERS }, (repo) => {
    repo.commit({ "b.txt": "b\n", [ENTRY]: ANSWERS });
    assert.match(repo.check().out, /The ledger already has this answer, word for word, in known-unknowns\/7-older\.md/);
    repo.commit({ "known-unknowns/7-older.md": "# Gone\n" });
    assert.match(repo.check().out, /Ledger: known-unknowns\/7-older\.md is already in the ledger and must stay/);
  });
});

test("REQ-0010-03: a change cannot hide its files with .gitattributes", () => {
  within({ "package.json": MANIFEST }, (repo) => {
    repo.commit({ "package.json": WITH_DEP, ".gitattributes": "* -diff\n*.json binary\n", [ENTRY]: ANSWERS });
    const r = repo.check();
    assert.equal(r.code, 1);
    assert.match(r.out, /adds date-fns/);
  });
});

test("REQ-0010-01: renamed, deleted, binary and oddly named files are read", () => {
  const code = "export const total = (a, b) => a + b;\nexport const half = (a) => a / 2;\nexport const zero = 0;\n";
  within(
    { "src/old name.ts": code, "src/gone.ts": "export const gone = 1;\n", "logo.png": Buffer.from([1, 0, 2]) },
    (repo) => {
      repo.git("mv", "src/old name.ts", 'src/new "ñ"\n.ts');
      repo.git("rm", "-q", "src/gone.ts");
      repo.commit({ "logo.png": Buffer.from([3, 0, 4]), "empty.txt": "", [ENTRY]: ANSWERS });
      const r = repo.check();
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /Still open: KU-09\./);
      assert.match(r.out, /deletes .*src\/gone\.ts/);
      assert.doesNotMatch(r.out, /old name/);
    },
  );
});

test("REQ-0010-03: a file that is too large to read is not a pass, unless the settings ignore it", () => {
  const large = "x\n".repeat(2_600_000);
  within({ "a.txt": "a\n", "loose.json": '{ "ignore": ["*.csv"] }' }, (repo) => {
    repo.commit({ "data.csv": large, "b.txt": "b\n", [ENTRY]: ANSWERS });
    const r = repo.check([...BY_HAND, "--report", "out"]);
    assert.equal(r.code, 1);
    assert.match(r.out, /Not checked\. There is no readable diff for data\.csv/);
    assert.match(repo.read("out/ku-cards.xml"), /errors="1".*\n.*<error message="Not checked/);
    assert.equal(repo.check([...BY_HAND, "--config", "loose.json"]).code, 0);
  });
});

test("REQ-0010-07: a link that the change plants does not lead the reports elsewhere", () => {
  within({ "a.txt": "a\n" }, (repo) => {
    const outside = mkdtempSync(join(tmpdir(), "ku-outside-"));
    try {
      repo.commit({ "b.txt": "b\n", "out/keep.txt": "", [ENTRY]: ANSWERS });
      symlinkSync(join(outside, "target"), join(repo.root, "out/ku-cards.xml"));
      symlinkSync(outside, join(repo.root, "linked"));
      assert.equal(repo.check([...BY_HAND, "--report", "out"]).code, 0);
      assert.equal(existsSync(join(outside, "target")), false);
      assert.match(readFileSync(join(repo.root, "out/ku-cards.xml"), "utf8"), /^<\?xml/);
      const linked = repo.check([...BY_HAND, "--report", "linked"]);
      assert.equal(linked.code, 1);
      assert.match(linked.out, /the folder for the reports is a link/);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });
});

test("REQ-0010-02: --help explains itself, and an unknown option is an error", () => {
  within({ "a.txt": "a\n" }, (repo) => {
    const help = repo.check(["--help"]);
    assert.equal(help.code, 0);
    assert.match(help.out, /--number <n>/);
    assert.equal(repo.check(["--nubmer", "41"]).code, 1);
  });
});

const GATE = fileURLToPath(new URL("../..", import.meta.url));
const template = (name) => readFileSync(join(GATE, "templates", name), "utf8");

/** What each tool says about a pull request, and the setup we offer for it. */
const SETUPS = {
  "gitlab-ci.yml": { CI_MERGE_REQUEST_IID: "41", CI_MERGE_REQUEST_TARGET_BRANCH_NAME: "main" },
  "bitbucket-pipelines.yml": { BITBUCKET_PR_ID: "41", BITBUCKET_PR_DESTINATION_BRANCH: "main" },
  "azure-pipelines.yml": {
    SYSTEM_PULLREQUEST_PULLREQUESTID: "41",
    SYSTEM_PULLREQUEST_TARGETBRANCH: "refs/heads/main",
  },
  "circleci-config.yml": { NUMBER: "41", BASE: "main" }, // the job sets them from pipeline values
  Jenkinsfile: { CHANGE_ID: "41", CHANGE_TARGET: "main" },
};

test("REQ-0010-08: the commands of each setup work in a fresh clone", () => {
  for (const [name, variables] of Object.entries(SETUPS)) {
    const setup = template(`pipelines/${name}`);
    const commands = setup
      .split("\n")
      .map((l) => l.trim().replace(/^- /, ""))
      .filter((l) => /^(base=|git |gate=|node )/.test(l));
    assert.ok(commands.length >= 4, commands.join("\n"));
    within({ "package.json": MANIFEST }, (repo) => {
      repo.commit({ "package.json": WITH_DEP, [ENTRY]: ANSWERS });
      const copy = mkdtempSync(join(tmpdir(), "ku-setup-"));
      try {
        const work = join(copy, "work");
        repo.git("clone", "-q", "--branch", "change", `file://${repo.root}`, work);
        // Azure and Jenkins get every branch with the checkout. The others fetch the one they need
        if (commands.some((l) => l.startsWith("git fetch"))) repo.git("-C", work, "branch", "-rd", "origin/main");
        const script = commands
          .map((l) => (/^git (clone|-C)/.test(l) ? "" : l.replace(/^gate=.*/, `gate="${GATE}"`)))
          .join("\n");
        const { PATH, NODE_V8_COVERAGE } = process.env;
        const env = { PATH, NODE_V8_COVERAGE, HOME: copy, GIT_CONFIG_NOSYSTEM: "1", ...variables };
        const out = execFileSync("bash", ["-eo", "pipefail", "-c", script], { cwd: work, env, encoding: "utf8" });
        assert.match(out, /Still open: KU-01/);
        assert.match(out, /It only advises/);
        assert.match(readFileSync(join(work, "test-results/ku-cards.xml"), "utf8"), /failures="1"/);
      } finally {
        rmSync(copy, { recursive: true, force: true });
      }
    });
    // each one names the release, and gets the whole history
    assert.match(setup, new RegExp(`v${JSON.parse(readFileSync(join(GATE, "package.json"), "utf8")).version}`));
    if (name !== "Jenkinsfile") assert.match(setup, /# the whole history/);
  }
});

test("REQ-0010-04: the guide for the folder of the ledger is not an answer", () => {
  within({ "a.txt": "a\n" }, (repo) => {
    repo.commit({ "b.txt": "b\n", "known-unknowns/README.md": template("known-unknowns/README.md") });
    assert.match(repo.check().out, /0 of 3 questions answered/);
  });
});
