import assert from "node:assert/strict";
import test from "node:test";

import { ApiError, createApi } from "../../src/infra/github.mjs";
import { comment } from "../support/fake-github.mjs";

/** An API client whose answers are given in order. Waiting is noted, not done. */
const client = (...answers) => {
  const calls = [];
  const waits = [];
  const fetch = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body });
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  const api = createApi({
    url: "https://api.test",
    token: "t",
    repo: "acme/shop",
    fetch,
    wait: async (ms) => void waits.push(ms),
  });
  return { api, calls, waits };
};
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });

test("REQ-0006-06: waits as long as GitHub asks, but not forever", async () => {
  const { api, waits } = client(
    json({}, 429, { "retry-after": "7" }),
    json({}, 503, { "retry-after": "900" }),
    json({ changed_files: 3 }),
  );
  assert.equal(await api.changedFiles(1), 3);
  assert.deepEqual(waits, [7000, 30_000]);
});

test("REQ-0006-06: tries again when the limit is used up or nobody answers", async () => {
  const { api, waits } = client(
    json({}, 403, { "x-ratelimit-remaining": "0" }),
    new TypeError("fetch failed"),
    json({ changed_files: 1 }),
  );
  assert.equal(await api.changedFiles(1), 1);
  assert.deepEqual(waits, [1000, 2000]);
});

test("REQ-0006-06: gives up after three tries, and at once when trying again is pointless", async () => {
  const down = client(json({}, 500), json({}, 500), json({}, 500));
  await assert.rejects(down.api.changedFiles(1), (e) => e instanceof ApiError && e.status === 500);
  const refused = client(json({}, 403));
  await assert.rejects(refused.api.changedFiles(1), /answered 403 to GET \/repos\/acme\/shop\/pulls\/1/);
  assert.equal(refused.calls.length, 1);
});

test("REQ-0006-06: never repeats a request that adds a comment", async () => {
  const { api, calls } = client(json({}, 502));
  await assert.rejects(api.createComment(1, "text"), ApiError);
  assert.equal(calls.length, 1);
});

test("REQ-0006-08: does not take an odd answer for an empty one", async () => {
  await assert.rejects(client(json({ message: "moved" })).api.files(1), /not a list/);
  await assert.rejects(client(json({ message: "moved" })).api.comments(1), /list of comments/);
  await assert.rejects(client(json([])).api.changedFiles(1), /did not say how many/);
});

test("REQ-0006-05: file text by commit: missing, binary and too large", async () => {
  const text = client(new Response("a\nb"));
  assert.equal(await text.api.raw("src/a b#.ts", "main"), "a\nb");
  assert.equal(text.calls[0].url, "https://api.test/repos/acme/shop/contents/src/a%20b%23.ts?ref=main");
  assert.equal(await client(json({}, 404)).api.optional("x", "main"), null);
  await assert.rejects(client(json({}, 403)).api.optional("x", "main"), ApiError);
  assert.equal(await client(new Response(new Uint8Array([80, 0, 1]))).api.raw("x.png", "main"), "");
  await assert.rejects(client(new Response("x".repeat(5_000_001))).api.raw("x", "main"), /too large/);
});

test("REQ-0006-08: keeps only what the gate uses from a comment, and knows who wrote it", async () => {
  const { api } = client(
    json([
      comment(1, "one"),
      comment(2, "two", { by: "helper[bot]", folded: "RESOLVED" }),
      comment(3, "three", { app: "Helper" }),
      { ...comment(4, null), user: null, minimized: {} },
    ]),
  );
  const [first, bot, app, gone] = await api.comments(41);
  assert.deepEqual(first, {
    id: 1,
    node: "IC_1",
    body: "one",
    url: "https://github.com/acme/shop/pull/41#issuecomment-1",
    login: "ana",
    isBot: false,
    folded: null,
  });
  assert.deepEqual([bot.isBot, bot.folded, app.app, app.isBot], [true, "resolved", "Helper", false]);
  assert.deepEqual([gone.login, gone.body, gone.folded], ["", "", "unknown"]);
  await assert.rejects(client(json([null])).api.comments(41), /a comment is not an object/);
});

test("REQ-0001-11: asks GitHub whether an account may write, and an account that is gone may not", async () => {
  const may = async (...answers) => client(...answers).api.mayWrite("bo");
  assert.equal(await may(json({ permission: "admin" })), true);
  assert.equal(await may(json({ permission: "write" })), true);
  for (const no of [json({ permission: "read" }), json({ permission: "none" }), json([]), json({}, 404)])
    assert.equal(await may(no), false);
  await assert.rejects(may(json({}, 403)), ApiError);
});

test("REQ-0004-10: a comment that GitHub does not fold is no silent success", async () => {
  await client(json({ data: { minimizeComment: {} } })).api.fold("IC_1");
  await assert.rejects(client(json({ errors: [{ type: "FORBIDDEN" }] })).api.fold("IC_1"), /did not fold it/);
});

test("REQ-0005-08: asks for the commit that a branch points to now", async () => {
  const sha = "c".repeat(40);
  const { api, calls } = client(json({ ref: "refs/heads/release/a#b", object: { type: "commit", sha } }));
  assert.equal(await api.tip("release/a#b"), sha);
  assert.equal(calls[0].url, "https://api.test/repos/acme/shop/git/ref/heads/release/a%23b");
  for (const odd of [[], {}, { object: { sha: "main" } }])
    await assert.rejects(client(json(odd)).api.tip("main"), /did not say where the branch is/);
});

test("REQ-0006-05: asks for the commit where a change began, without the list of what changed", async () => {
  const [base, head, sha] = ["b", "a", "d"].map((c) => c.repeat(40));
  const { api, calls } = client(json({ merge_base_commit: { sha }, commits: [] }));
  assert.equal(await api.mergeBase(base, head), sha);
  // the first page would bring up to 300 files along
  assert.equal(calls[0].url, `https://api.test/repos/acme/shop/compare/${base}...${head}?per_page=1&page=2`);
  await assert.rejects(client(json({ merge_base_commit: null })).api.mergeBase(base, head), /where the change began/);
});
