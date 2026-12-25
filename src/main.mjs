// Entry point of the action: puts the parts together and runs the gate once.

import { run } from "./app/gate.mjs";
import { loadDeck } from "./infra/deck.mjs";
import { createApi } from "./infra/github.mjs";
import { giveUp, readSettings, reporter, writeOutcome } from "./infra/runner.mjs";

try {
  const { event, mode, configPath, workflowPath, ...access } = readSettings();
  const api = createApi(access);
  writeOutcome(await run({ event, api, deck: loadDeck(), mode, configPath, workflowPath, say: reporter }));
} catch (error) {
  giveUp(error);
}
