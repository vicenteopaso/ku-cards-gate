// After a comment: read the answers, bring the board up to date, and run the check again when
// its verdict is no longer true. Nothing else in the pipeline runs for an answer (ADR-0016).

import { ApiError } from "../infra/github.mjs";
import { run } from "./gate.mjs";

/** @typedef {import("../../types/index.d.ts").Api} Api */
/** @typedef {import("../../types/index.d.ts").CheckRun} CheckRun */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").ReplyEvent} ReplyEvent */
/** @typedef {import("../../types/index.d.ts").Reporter} Reporter */
/** @typedef {import("../../types/index.d.ts").Runs} Runs */

const TITLE = "Known unknowns";
const PAUSE = 5000;
const UNTIL_IT_STARTS = 4; // pauses
const UNTIL_IT_ENDS = 48;

/** @param {unknown} error */
const messageOf = (error) => {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : String(error);
  const reason = error.reason ? ` (${error.reason})` : "";
  const hint = error.status === 403 ? ". Does this workflow have actions: write?" : "";
  return `${error.message}${reason}${hint}`;
};

/**
 * The newest run of the check, once it has come to an end. One that is still under way may or
 * may not have seen the new answer, and it writes to the same comment.
 *
 * @param {Runs} runs @param {string} workflow @param {string} sha
 */
const settled = async (runs, workflow, sha) => {
  let found = await runs.latest(workflow, sha);
  for (let n = 1; n <= (found ? UNTIL_IT_ENDS : UNTIL_IT_STARTS) && !found?.isDone; n += 1) {
    await runs.wait(PAUSE);
    found = await runs.latest(workflow, sha);
  }
  return found;
};

/** Make the check say what is true now. @param {Runs} runs @param {CheckRun | null} last @param {boolean} isGood @param {string} workflow @returns {Promise<string>} what happened */
const follow = async (runs, last, isGood, workflow) => {
  if (!last) {
    throw new Error(
      `the workflow ${workflow} has no run for the newest commit. Is that the file with the check? If it is another one, name it in "workflow"`,
    );
  }
  if (!last.isDone) throw new Error("the check is still running after four minutes. Comment again when it is done");
  if (last.conclusion === "action_required")
    return "The check waits for somebody to approve its run. It reads the answers then.";
  if ((last.conclusion === "success") === isGood) return `The check says so already: ${isGood ? "green" : "red"}.`;
  await runs.again(last.id, isGood);
  return `The check runs again, to turn ${isGood ? "green" : "red"}.`;
};

/**
 * @param {{ event: ReplyEvent, api: Api, runs: Runs, deck: Deck, workflow: string, configPath: string, pictures?: string, say: Reporter }} input
 *   workflow: the name of the file with the check
 * @returns {Promise<boolean>} whether the board and the check are up to date. An open question is no failure here
 */
export const answer = async ({ event, api, runs, deck, workflow, configPath, pictures, say }) => {
  if (!event.isPull || !event.isOpen) {
    say.notice(TITLE, "Nothing to do: this comment is not on an open pull request.");
    return true;
  }
  try {
    const pullRequest = await api.pull(event.number);
    const last = await settled(runs, workflow, pullRequest.headSha);
    const outcome = await run({
      event: { name: "issue_comment", owner: event.owner, pullRequest },
      api,
      deck,
      mode: null,
      configPath,
      workflowPath: `.github/workflows/${workflow}`,
      pictures,
      // the check itself says what is wrong. Here it is only news
      say: { notice: say.notice, warning: say.notice, error: say.notice },
      place: "comment",
    });
    say.notice(TITLE, await follow(runs, last, !outcome.failed, workflow));
    return true;
  } catch (error) {
    say.error(TITLE, `The check could not be brought up to date: ${messageOf(error)}.`);
    return false;
  }
};
