// Entry point of the action: puts the parts together and runs the gate once.

import { run } from "./app/gate.mjs";
import { loadDeck } from "./infra/deck.mjs";
import { createApi } from "./infra/github.mjs";
import { giveUp, readSettings, reporter, writeOutcome } from "./infra/runner.mjs";

try {
  const { event, mode, configPath, workflowPath, pictures, ...access } = readSettings();
  const how = { mode, configPath, workflowPath, pictures, say: reporter, place: /** @type {const} */ ("comment") };
  writeOutcome(await run({ event, api: createApi(access), deck: loadDeck(), ...how }));
} catch (error) {
  giveUp(error);
}
