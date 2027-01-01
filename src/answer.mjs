// Entry point of the action that an answer starts.

import { answer } from "./app/answer.mjs";
import { loadDeck } from "./infra/deck.mjs";
import { createApi } from "./infra/github.mjs";
import { finish, giveUp, readAnswerSettings, reporter } from "./infra/runner.mjs";
import { createRuns } from "./infra/runs.mjs";

try {
  const { event, workflow, configPath, pictures, ...access } = readAnswerSettings();
  const [api, runs] = [createApi(access), createRuns(access)];
  finish(await answer({ event, api, runs, deck: loadDeck(), workflow, configPath, pictures, say: reporter }));
} catch (error) {
  giveUp(error);
}
