import assert from "node:assert/strict";
import test from "node:test";

import { answer } from "../../src/app/answer.mjs";
import { parseComments, parsePull, parseReply, parseRuns } from "../../src/domain/event.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { comment, commented, pullRequest } from "../support/fake-github.mjs";

const SAID = comment(1, "### KU-14\nThe clock.\n### KU-15\nThe export test, and I ran it.\n### KU-16\nNothing.");
const run = (status, conclusion = null) => parseRuns({ workflow_runs: [{ id: 7, status, conclusion }] });

/** The action with a check that goes through these states, one for each time it is asked. */
const start = async (states) => {
  const [log, again, posted] = [[], [], []];
  let waits = 0;
  let asked = 0;
  const say = (_, message) => void log.push(message);
  const isFine = await answer({
    event: parseReply(commented(SAID)),
    api: {
      pull: async () => parsePull(pullRequest({ body: "", files: [] }).pull_request),
      tip: async () => "b".repeat(40),
      optional: async () => null,
      files: async () => [],
      comments: async () => parseComments([SAID]),
      createComment: async (_, body) => void posted.push({ body, after: asked }),
      fold: async () => {},
    },
    runs: {
      latest: async () => states[Math.min(asked++, states.length - 1)],
      again: async (id, onlyFailed) => void again.push([id, onlyFailed]),
      wait: async () => void (waits += 1),
    },
    deck: loadDeck(),
    workflow: "ku-cards.yml",
    configPath: ".github/ku-cards.json",
    say: { notice: say, warning: say, error: say },
  });
  return { isFine, log: log.join("\n"), again, posted, waits, asked };
};

test("REQ-0013-04: waits for a check that is under way, because it writes to the same comment", async () => {
  const r = await start([null, run("queued"), run("in_progress"), run("completed", "failure")]);
  assert.ok(r.isFine, r.log);
  assert.equal(r.waits, 3);
  assert.equal(r.posted[0].after, 4, "the board is written after the check has come to its end");
  assert.deepEqual(r.again, [[7, true]]);
});

test("REQ-0013-04: a check that read the answer itself is not started again", async () => {
  const r = await start([run("in_progress"), run("completed", "success")]);
  assert.deepEqual([r.isFine, r.again], [true, []]);
});

test("REQ-0013-05: a check that never ends, or that does not exist, is said aloud", async () => {
  const stuck = await start([run("in_progress")]);
  assert.equal(stuck.isFine, false);
  assert.match(stuck.log, /the check is still running after four minutes/);
  assert.equal(stuck.posted.length, 1, "the answer is on the board all the same");
  const none = await start([null]);
  assert.equal(none.isFine, false);
  assert.equal(none.waits, 4);
  assert.match(none.log, /ku-cards\.yml has no run for the newest commit\. Is that the file with the check\?/);
});
