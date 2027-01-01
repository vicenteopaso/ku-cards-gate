import assert from "node:assert/strict";
import test from "node:test";

import { run } from "../../src/app/gate.mjs";
import { parseEvent, parsePull } from "../../src/domain/event.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { pullRequest } from "../support/fake-github.mjs";

test("REQ-0006-11: a fault in the gate is described in the log, not in the comment", async () => {
  const posted = [];
  const said = [];
  const note = (level) => (_, message) => said.push(`${level}: ${message}`);
  const outcome = await run({
    event: parseEvent("pull_request", pullRequest({ body: "", files: [{}] })),
    api: {
      pull: async () => parsePull(pullRequest({ body: "", files: [{}] }).pull_request),
      tip: async () => "b".repeat(40),
      optional: async () => null,
      files: async () => [
        {
          get filename() {
            throw new Error("secret detail in /srv/app");
          },
        },
      ],
      comments: async () => [],
      createComment: async (_, body) => void posted.push(body),
    },
    deck: loadDeck(),
    mode: "block",
    configPath: ".github/ku-cards.json",
    workflowPath: "",
    place: "comment",
    say: { notice: note("notice"), warning: note("warning"), error: note("error") },
  });
  assert.deepEqual([outcome.result, outcome.failed], ["error", true]);
  assert.match(posted[0], /\*\*Not checked\.\*\* The gate itself failed\. The log of the check says more\./);
  assert.doesNotMatch(posted[0], /secret detail/);
  assert.match(said.at(-1), /^error: Not checked\. The gate itself failed\. secret detail/);
});
