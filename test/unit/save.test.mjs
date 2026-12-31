import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers";

import { BRANCH, save } from "../../src/app/save.mjs";
import { parsePush } from "../../src/domain/event.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { createStore } from "../../src/infra/store.mjs";
import { fakeRepository } from "../support/fake-repository.mjs";
import { randomFrom } from "../support/random.mjs";

const deck = loadDeck();
const ON = { ".github/ku-cards.json": '{ "ledger": true }' };
const SAID = "### KU-14\nThat a name never has a comma.\n";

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
const entries = (repository, ref = "main") =>
  Object.keys(repository.files(ref)).filter((p) => p.startsWith("known-unknowns/"));

test("REQ-0008-10: the answers of a merged pull request are saved on the default branch", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { body: SAID });
  const r = await start(repository, push);
  assert.ok(r.isFine);
  assert.equal(r.log, "notice: Saved known-unknowns/57-export-orders.md.");
  assert.match(
    repository.files("main")["known-unknowns/57-export-orders.md"],
    /^# 57: Export orders\n[\s\S]*comma\.\n$/,
  );
  assert.equal(repository.messages.at(-1), "docs: keep the answers of pull request 57");

  const none = await start(repository, repository.merge(58, { body: "A typo." }));
  assert.ok(none.isFine);
  assert.match(none.log, /58 has no answers in its description, so there is nothing to save/);
  assert.equal(entries(repository).length, 1);
});

test("REQ-0008-10: only what was merged into the default branch counts, in the folder of the settings", async () => {
  const repository = fakeRepository({ files: { ".github/ku-cards.json": '{ "ledger": "docs/said" }' } });
  await start(repository, repository.merge(57, { body: SAID }));
  assert.ok("docs/said/57-export-orders.md" in repository.files("main"));
  const push = repository.merge(58, { body: SAID });
  const elsewhere = await start(repository, { ...push, ref: "refs/heads/next" });
  assert.match(elsewhere.log, /Answers are saved after a push to main/);
  repository.pulls.get(58).base = "next";
  const other = await start(repository, push);
  assert.match(other.log, /No pull request was merged with this push/);
  assert.deepEqual(other.waits, [5000]); // GitHub got a second chance to connect them
  const off = fakeRepository();
  assert.match((await start(off, off.merge(1, { body: SAID }))).log, /The ledger is off, so nothing is saved/);
});

test("REQ-0008-11: a secret in the description is never saved, and never repeated", async () => {
  const token = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  // the second one has a character in it that nobody sees
  for (const secret of [token, `${token.slice(0, 9)}\u200b${token.slice(9)}`]) {
    const repository = fakeRepository({ files: ON });
    const r = await start(repository, repository.merge(57, { body: `${SAID}Try ${secret}` }));
    assert.equal(r.isFine, false);
    assert.match(r.log, /^error: The answers of pull request 57 were not saved: its description holds what looks like/);
    assert.ok(!r.log.includes(token.slice(9)));
    assert.deepEqual(entries(repository), []);
  }
});

test("REQ-0008-12: an entry is written once, also when the title has changed", async () => {
  const repository = fakeRepository({ files: ON });
  const push = repository.merge(57, { body: SAID });
  await start(repository, push);
  const before = repository.messages.length;
  Object.assign(repository.pulls.get(57), { title: "Other words", body: "### KU-14\nSomething else.\n" });
  const again = await start(repository, push);
  assert.ok(again.isFine);
  assert.match(again.log, /57 has an entry, known-unknowns\/57-export-orders\.md\. It stays as it is/);
  assert.equal(repository.messages.length, before);
});

test("REQ-0008-13: a commit that comes too late is tried again", async () => {
  let late = 2;
  const before = ({ method, path }) =>
    method === "PUT" && path.includes("known-unknowns") && late-- > 0
      ? {
          status: 409,
          value: { message: `known-unknowns/57.md is at ${"a".repeat(40)} but expected ${"b".repeat(40)}` },
        }
      : undefined;
  const repository = fakeRepository({ files: ON, before });
  const r = await start(repository, repository.merge(57, { body: SAID }));
  assert.match(r.log, /^notice: Saved/);
  assert.equal(r.waits.length, 2);

  late = 99;
  const never = await start(repository, repository.merge(58, { body: SAID }));
  assert.equal(never.isFine, false);
  assert.match(never.log, /58 were not saved: main has changed/);
});

test("REQ-0008-14: started by hand with a number", async () => {
  const repository = fakeRepository({ files: ON });
  repository.merge(57, { body: SAID }); // its run never came
  const byHand = { ref: "refs/heads/main", repository: { default_branch: "main" } };
  assert.match((await start(repository, byHand, { number: 57 })).log, /^notice: Saved/);
  const gone = await start(repository, byHand, { number: 99 });
  assert.equal(gone.isFine, false);
  assert.match(gone.log, /^error: No answers were saved: there is no pull request 99/);
  repository.pulls.set(60, { number: 60, title: "x", body: SAID, base: "main", head: "x", merged: false });
  assert.match((await start(repository, byHand, { number: 60 })).log, /pull request 60 was not merged into main/);
});

test("REQ-0008-14: one that fails does not keep the others from being saved, and says why", async () => {
  const before = ({ method, path }) =>
    method === "PUT" && path.includes("/57-") ? { status: 500, value: "" } : undefined;
  const repository = fakeRepository({ files: ON, before });
  const [a, b] = [repository.merge(57, { body: SAID }), repository.merge(58, { body: SAID })];
  const r = await start(repository, { ...b, commits: [...a.commits, ...b.commits] });
  assert.equal(r.isFine, false);
  assert.match(r.log, /^error: The answers of pull request 57 were not saved: GitHub answered 500/m);
  assert.deepEqual(entries(repository), ["known-unknowns/58-export-orders.md"]);

  const powerless = ({ method }) =>
    method !== "GET" ? { status: 403, value: { message: "Resource not accessible by integration" } } : undefined;
  const closed = fakeRepository({
    files: ON,
    before: (q) => (q.path === "/graphql" ? undefined : powerless(q)),
  });
  const refused = await start(closed, closed.merge(57, { body: SAID }));
  assert.match(refused.log, /Resource not accessible by integration.*Does the workflow have contents: write/);
});

test("REQ-0008-15: a protected branch gets the entries through one pull request, which others join", async () => {
  const repository = fakeRepository({ files: ON, isProtected: true });
  const first = await start(repository, repository.merge(57, { body: SAID }));
  assert.ok(first.isFine, first.log);
  assert.match(first.log, /answers of pull request 57 are in the open pull request from ku-cards\/entries/);
  await start(repository, repository.merge(58, { body: SAID }));
  assert.deepEqual(entries(repository), []);
  assert.equal(entries(repository, BRANCH).length, 2);
  assert.equal([...repository.pulls.values()].filter((p) => p.head === BRANCH).length, 1);
  assert.doesNotMatch(repository.openFrom(BRANCH).body, /comma/);

  // a second start changes nothing
  const commits = repository.messages.length;
  assert.ok((await start(repository, { ref: "", repository: { default_branch: "main" } }, { number: 58 })).isFine);
  assert.equal(repository.messages.length, commits);

  const last = await start(repository, repository.merge(repository.openFrom(BRANCH).number));
  assert.match(last.log, /entries are merged, and the branch ku-cards\/entries is gone/);
  assert.equal(entries(repository).length, 2);
  assert.ok(!repository.branches.has(BRANCH));
  assert.equal(repository.openFrom(BRANCH), undefined);

  // the next one starts anew, also when a merge has left the branch behind
  await start(repository, repository.merge(59, { body: SAID }));
  repository.merge(repository.openFrom(BRANCH).number);
  await start(repository, repository.merge(60, { body: SAID }));
  assert.equal(entries(repository, BRANCH).length, 4);
  assert.ok(repository.openFrom(BRANCH));
});

test("REQ-0008-15: without the right to open a pull request it fails and names the setting", async () => {
  const repository = fakeRepository({ files: ON, isProtected: true, mayOpen: false });
  const r = await start(repository, repository.merge(57, { body: SAID }));
  assert.equal(r.isFine, false);
  assert.match(r.log, /"Allow GitHub Actions to create and approve pull requests"/);
  assert.match(r.log, /https:\/\/github\.com\/acme\/shop\/compare\/main\.\.\.ku-cards\/entries\?expand=1/);
  assert.equal(entries(repository, BRANCH).length, 1);
  // somebody opens it by hand, and the next entry joins it
  repository.pulls.set(70, { number: 70, title: "x", body: "", base: "main", head: BRANCH, merged: false });
  assert.ok((await start(repository, repository.merge(58, { body: SAID }))).isFine);
  assert.equal(entries(repository, BRANCH).length, 2);
});

test("REQ-0008-13, REQ-0008-15: runs that overlap lose nothing, also while somebody merges the entries", async () => {
  for (let seed = 1; seed <= 150; seed += 1) {
    const slow = randomFrom(seed);
    const repository = fakeRepository({ files: ON, isProtected: seed % 3 > 0 });
    const runs = [];
    const numbers = [57, 58, 59, 60];
    for (const number of numbers) {
      runs.push(start(repository, repository.merge(number, { body: SAID }), { slow }));
      for (let n = slow.below(120); n > 0; n -= 1) await new Promise(setImmediate);
      const waiting = repository.openFrom(BRANCH);
      if (waiting && slow.below(2)) runs.push(start(repository, repository.merge(waiting.number), { slow }));
    }
    const done = await Promise.all(runs);
    const said = `seed ${seed}\n${done.map((d) => d.log).join("\n")}`;
    assert.ok(
      done.every((d) => d.isFine),
      said,
    );
    // whatever is not on the default branch is in the one open pull request
    const waiting = repository.openFrom(BRANCH);
    const all = new Set([...entries(repository), ...(waiting ? entries(repository, BRANCH) : [])]);
    assert.deepEqual(
      [...all].sort(),
      numbers.map((n) => `known-unknowns/${n}-export-orders.md`),
      said,
    );
    if (waiting) {
      assert.ok((await start(repository, repository.merge(waiting.number))).isFine);
      assert.equal(entries(repository).length, numbers.length, said);
    }
    assert.ok(!repository.branches.has(BRANCH), said);
  }
});

test("REQ-0008-15: an entry that came too late for the merge of the others gets a pull request of its own", async () => {
  let merged = false;
  const before = ({ method, path }, repository) => {
    const open = repository.openFrom(BRANCH);
    if (merged || method !== "GET" || !path.endsWith("/pulls") || entries(repository, BRANCH).length < 2) return;
    // GitHub still calls it open, but the merge took only what was there before
    merged = true;
    const only = ["known-unknowns/57-export-orders.md"].map((p) => [p, repository.files(BRANCH)[p]]);
    repository.merge(open.number, { files: Object.fromEntries(only) });
    return { status: 200, value: [{ number: open.number }] };
  };
  const repository = fakeRepository({ files: ON, isProtected: true, before });
  await start(repository, repository.merge(57, { body: SAID }));
  const r = await start(repository, repository.merge(58, { body: SAID }));
  assert.ok(r.isFine && merged, r.log);
  assert.equal(entries(repository).length, 1);
  assert.ok(repository.openFrom(BRANCH));
  assert.ok("known-unknowns/58-export-orders.md" in repository.files(BRANCH));
});

test("REQ-0008-10: a fork cannot use the name of our branch to have its answers forgotten", async () => {
  const repository = fakeRepository({ files: ON });
  const r = await start(repository, repository.merge(57, { body: SAID, head: BRANCH }));
  assert.match(r.log, /^notice: Saved/);
});
