// Entry point of the second action: saves the answers after a merge.

import { save } from "./app/save.mjs";
import { loadDeck } from "./infra/deck.mjs";
import { finish, giveUp, readSaveSettings, reporter } from "./infra/runner.mjs";
import { createStore } from "./infra/store.mjs";

try {
  const { event, number, configPath, ...access } = readSaveSettings();
  finish(await save({ event, api: createStore(access), deck: loadDeck(), number, configPath, say: reporter }));
} catch (error) {
  giveUp(error);
}
