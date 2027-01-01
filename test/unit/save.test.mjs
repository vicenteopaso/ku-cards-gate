import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers";

import { save } from "../../src/app/save.mjs";
import { parsePush } from "../../src/domain/event.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { createStore } from "../../src/infra/store.mjs";
import { comment } from "../support/fake-github.mjs";
import { fakeRepository } from "../support/fake-repository.mjs";
import { randomFrom } from "../support/random.mjs";

const deck = loadDeck();
const ON = { ".github/ku-cards.json": '{ "ledger": true }' };
const SAID = "### KU-14\nThat a name never has a comma.\n";
const BY_HAND = { ref: "refs/heads/main", repository: { default_branch: "main" } };

/** One run of the action on a repository. `slow` lets other runs in between its requests. */
const start = async (repository, payload, { number = null, slow } = {}) => {
  const log = [];
  const say = (level) => (_, message) => log.push(`${level}: ${message}`);
  const waits = [];
  const rest = async () => {
    for (let n = slow?.below(6) ?? 0; n > 0; n -= 1) await new Promise(setImmediate);
  };
  const api = createStore({
    url: "https://api.test",
    token: "t",
    repo: "acme/shop",
    fetch: async (...request) => {
      await rest();
      return repository.fetch(...request);
    },
    wait: async (ms) => {
      waits.push(ms);
      await rest();
    },
  });
  const isFine = await save({
    event: parsePush(payload),
    api,
    deck,
    number,
    configPath: ".github/ku-cards.json",
    say: { notice: say("notice"), warning: say("warning"), error: say("error") },
  });
  return { isFine, log: log.join("\n"), waits };
};

test("REQ-0008-10: the answers of a merged pull request become a note on its commit", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { said: SAID });
  const r = await start(repository, push);
  assert.ok(r.isFine, r.log);
  assert.match(r.log, new RegExp(`^notice: Kept the answers of pull request 57 as a note on commit ${push.after}`));
  assert.deepEqual(Object.keys(repository.notes()), [push.after]);
  assert.match(repository.notes()[push.after], /^# 57: Export orders\n[\s\S]*comma\.\n$/);

  const none = await start(repository, repository.merge(58, { said: "Nice work." }));
  assert.ok(none.isFine);
  assert.match(none.log, /Nobody has answered a question on pull request 58, so there is nothing to keep/);
  assert.equal(repository.history(), 1);
});

test("REQ-0008-15: keeping the answers adds no commit to a branch and opens no pull request", async () => {
  const repository = fakeRepository({ files: ON });
  await start(repository, repository.merge(57, { said: SAID }));
  await start(repository, repository.merge(58, { said: SAID }));
  const written = repository.requests.filter((q) => q.method !== "GET" && q.path !== "/graphql");
  for (const { method, path, body } of written) {
    assert.match(path, /\/git\/(trees|commits|refs|refs\/notes\/ku-cards)$/);
    if (path.endsWith("/refs")) assert.equal(body.ref, "refs/notes/ku-cards");
    if (method === "PATCH") assert.equal(body.force, false);
  }
  assert.equal(repository.history(), 2);
});

test("REQ-0008-10: who wrote an answer is kept with it, and only those who may answer are heard", async () => {
  const repository = fakeRepository({ files: ON, access: { bo: "write" } });
  const push = repository.merge(57, {
    said: [
      comment(1, `${SAID}\nAnswered-by: Claude`),
      comment(2, "### KU-15\nThe export test, and I ran it.\n\nAnswered-by: human", { by: "bo" }),
      comment(3, "### KU-16\nEverything is fine.", { by: "stranger" }),
    ],
  });
  await start(repository, push);
  const note = repository.notes()[push.after];
  assert.match(note, /comma\.\n\nAnswered-by: Claude \(ana\)\n/);
  assert.match(note, /I ran it\.\n\nAnswered-by: human \(bo\)\n/);
  assert.doesNotMatch(note, /Everything is fine/);
});

test("REQ-0008-10: answers from before they had a place of their own are in the description", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { body: `## Summary\nExports.\n\n${SAID}` });
  await start(repository, push);
  assert.match(repository.notes()[push.after], /comma/);
  const both = repository.merge(58, { body: SAID, said: "### KU-14\nThat nobody exports more than a year." });
  await start(repository, both);
  assert.match(repository.notes()[both.after], /more than a year/);
  assert.doesNotMatch(repository.notes()[both.after], /comma/);
});

test("REQ-0008-10: only what was merged into the default branch counts, and only with a ledger", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(58, { said: SAID });
  const elsewhere = await start(repository, { ...push, ref: "refs/heads/next" });
  assert.match(elsewhere.log, /Answers are kept after a push to main/);
  repository.pulls.get(58).base = "next";
  const other = await start(repository, push);
  assert.match(other.log, /No pull request was merged with this push/);
  assert.deepEqual(other.waits, [5000]); // GitHub got a second chance to connect them
  const off = fakeRepository();
  assert.match((await start(off, off.merge(1, { said: SAID }))).log, /The ledger is off, so nothing is kept/);
});

test("REQ-0008-11: a secret in an answer is never kept, and never repeated", async () => {
  const token = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  // the second one has a character in it that nobody sees
  for (const secret of [token, `${token.slice(0, 9)}\u200b${token.slice(9)}`]) {
    const repository = fakeRepository({ files: ON });
    const r = await start(repository, repository.merge(57, { said: `${SAID}Try ${secret}` }));
    assert.equal(r.isFine, false);
    assert.match(r.log, /^error: The answers of pull request 57 were not kept: one of them holds what looks like/);
    assert.ok(!r.log.includes(token.slice(9)));
    assert.deepEqual(repository.notes(), {});
  }
});

test("REQ-0008-12: a note is written once, also when the answers have changed", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { said: SAID });
  await start(repository, push);
  const before = repository.notes()[push.after];
  repository.pulls.get(57).title = "Other words";
  const again = await start(repository, push);
  assert.ok(again.isFine);
  assert.match(again.log, /has a note\. It stays as it is/);
  assert.equal(repository.notes()[push.after], before);
  assert.equal(repository.history(), 1);
});

test("REQ-0008-12: a note that Git has put into a folder is found as well", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { said: SAID });
  repository.commit("refs/notes/ku-cards", { [`${push.after.slice(0, 2)}/${push.after.slice(2)}`]: "# 57: x\n" });
  assert.match((await start(repository, push)).log, /has a note\. It stays as it is/);
  assert.equal(repository.history(), 1);
});

test("REQ-0008-13: a note that comes too late is tried again", async () => {
  let late = 2;
  const before = ({ method, path }) =>
    method === "PATCH" && path.endsWith("/refs/notes/ku-cards") && late-- > 0
      ? { status: 422, value: { message: "Update is not a fast forward" } }
      : undefined;
  const repository = fakeRepository({ files: ON, before });
  await start(repository, repository.merge(56, { said: SAID }));
  const r = await start(repository, repository.merge(57, { said: SAID }));
  assert.match(r.log, /^notice: Kept/);
  assert.equal(r.waits.length, 2);

  late = 99;
  const never = await start(repository, repository.merge(58, { said: SAID }));
  assert.equal(never.isFine, false);
  assert.match(never.log, /58 were not kept: other notes were written at the same moment/);
});

test("REQ-0008-13: runs that overlap lose nothing", async () => {
  for (let seed = 1; seed <= 150; seed += 1) {
    const slow = randomFrom(seed);
    const repository = fakeRepository({ files: ON });
    const runs = [];
    const pushes = [];
    for (const number of [57, 58, 59, 60]) {
      pushes.push(repository.merge(number, { said: SAID }));
      runs.push(start(repository, pushes.at(-1), { slow }));
      for (let n = slow.below(120); n > 0; n -= 1) await new Promise(setImmediate);
    }
    const done = await Promise.all(runs);
    const said = `seed ${seed}\n${done.map((d) => d.log).join("\n")}`;
    assert.ok(
      done.every((d) => d.isFine),
      said,
    );
    assert.deepEqual(Object.keys(repository.notes()).sort(), pushes.map((p) => p.after).sort(), said);
  }
});

test("REQ-0008-14: started by hand with a number", async () => {
  const repository = fakeRepository({ files: ON });
  repository.merge(57, { said: SAID }); // its run never came
  assert.match((await start(repository, BY_HAND, { number: 57 })).log, /^notice: Kept/);
  const gone = await start(repository, BY_HAND, { number: 99 });
  assert.equal(gone.isFine, false);
  assert.match(gone.log, /^error: No answers were kept: there is no pull request 99/);
  Object.assign(repository.pulls.get(57), { merged: false });
  assert.match((await start(repository, BY_HAND, { number: 57 })).log, /pull request 57 was not merged into main/);
});

test("REQ-0008-14: one that fails does not keep the others from their note, and says why", async () => {
  const before = ({ path }) => (path.endsWith("/issues/57/comments") ? { status: 500, value: "" } : undefined);
  const repository = fakeRepository({ files: ON, before });
  const [a, b] = [repository.merge(57, { said: SAID }), repository.merge(58, { said: SAID })];
  const r = await start(repository, { ...b, commits: [...a.commits, ...b.commits] });
  assert.equal(r.isFine, false);
  assert.match(r.log, /^error: The answers of pull request 57 were not kept: GitHub answered 500/m);
  assert.deepEqual(Object.keys(repository.notes()), [b.after]);

  const powerless = ({ method, path }) =>
    method !== "GET" && path !== "/graphql"
      ? { status: 403, value: { message: "Resource not accessible by integration" } }
      : undefined;
  const closed = fakeRepository({ files: ON, before: powerless });
  const refused = await start(closed, closed.merge(57, { said: SAID }));
  assert.match(refused.log, /Resource not accessible by integration.*Does the workflow have contents: write/);
});
