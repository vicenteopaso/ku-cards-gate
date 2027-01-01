// The action that saves the answers: the real entry point against a repository on a local server.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { runAction } from "../support/fake-github.mjs";
import { fakeRepository } from "../support/fake-repository.mjs";

const ROOT = join(import.meta.dirname, "../..");
const ON = { ".github/ku-cards.json": '{ "ledger": true }' };
const SAID = "### KU-14\nThat a name never has a comma.\n\nCloses #12\n";

const run = async (repository, payload, inputs = {}) => {
  const server = await repository.listen();
  try {
    const env = Object.fromEntries(Object.entries(inputs).map(([name, v]) => [`INPUT_${name.toUpperCase()}`, v]));
    return await runAction(server, payload, { eventName: "push", entry: "save", env });
  } finally {
    await server.close();
  }
};

test("REQ-0008-10, REQ-0008-16: a merge leaves one note, and only the answers are in it", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { title: "Export orders", body: "Exports the orders.", said: SAID });
  const r = await run(repository, push);
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^::notice title=Known unknowns::Kept the answers of pull request 57 as a note on commit/);
  // REQ-0008-18
  assert.match(r.stdout, /, or at https:\/\/github\.com\/acme\/shop\/commits\/refs\/notes\/ku-cards\.$/m);
  const text = repository.notes()[push.after];
  assert.match(text, /never has a comma/);
  assert.doesNotMatch(text, /Exports the orders|Closes/);
});

test("REQ-0008-14: a run that keeps nothing it should have kept fails", async () => {
  const repository = fakeRepository({ files: ON });
  const byHand = { ref: "refs/heads/main", repository: { default_branch: "main" } };
  const gone = await run(repository, byHand, { number: "99" });
  assert.equal(gone.code, 1);
  assert.match(gone.stdout, /^::error title=Known unknowns::No answers were kept: there is no pull request 99$/m);
  const odd = await run(repository, byHand, { number: "57; ls" });
  assert.equal(odd.code, 1);
  assert.match(odd.stdout, /number must be the number of a pull request/);
});

test("REQ-0008-14: the action starts this entry point, with these inputs", () => {
  const action = readFileSync(join(ROOT, "save/action.yml"), "utf8");
  assert.match(action, /^ {2}main: \.\.\/src\/save\.mjs$/m);
  assert.match(action, /^ {2}using: node24$/m);
  const runner = readFileSync(join(ROOT, "src/infra/runner.mjs"), "utf8");
  for (const name of ["number", "config-path", "github-token"]) {
    assert.match(action, new RegExp(`^ {2}${name}:$`, "m"));
    assert.ok(runner.includes(`input("${name}")`));
  }
});
