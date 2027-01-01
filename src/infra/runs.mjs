// The runs of the workflow that holds the check. Only the action that answers start loads this
// module: it is the only one whose token may start a run again (ADR-0016).

import { parseRuns } from "../domain/event.mjs";
import { ApiError, createClient } from "./github.mjs";

/** @typedef {import("../../types/index.d.ts").Runs} Runs */
/** @typedef {import("./github.mjs").Access} Access */

/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {Access} access @returns {Runs} */
export const createRuns = (access) => {
  const { call, base, get } = createClient(access);
  const { wait = sleep } = access;

  return {
    wait,

    async latest(workflow, sha) {
      const query = new URLSearchParams({ head_sha: sha, event: "pull_request", per_page: "1" });
      try {
        return parseRuns(await get(`/actions/workflows/${encodeURIComponent(workflow)}/runs?${query}`));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null; // no such workflow
        throw error;
      }
    },

    async again(id, onlyFailed) {
      await call("POST", `${base}/actions/runs/${id}/${onlyFailed ? "rerun-failed-jobs" : "rerun"}`);
    },
  };
};
