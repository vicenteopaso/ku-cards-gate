// The calls that write entries of the ledger to the repository. Only the action that saves
// the answers after a merge loads this module (ADR-0014).

import { isCommit, isObject, parseMerged } from "../domain/event.mjs";
import { ApiError, createApi, createClient, encoded } from "./github.mjs";

/** @typedef {import("../../types/index.d.ts").Merged} Merged */
/** @typedef {import("../../types/index.d.ts").Store} Store */
/** @typedef {import("./github.mjs").Access} Access */

const AT_ONCE = 50; // commits in one question
const NOWHERE = "0".repeat(40);

const FIELDS = "number title body url merged baseRefName headRefName";
const ONE = `query ($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) { pullRequest(number: $number) { ${FIELDS} } }
}`;
/** @param {string[]} commits checked by the caller: they become part of the question */
const behind = (commits) => `query ($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${commits.map((sha, i) => `c${i}: object(oid: "${sha}") { ... on Commit { associatedPullRequests(first: 10) { nodes { ${FIELDS} } } } }`).join("\n    ")}
  }
}`;
const ID = "query ($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { id } }";
const REMOVE = `mutation ($id: ID!, $ref: GitRefname!, $at: GitObjectID!, $to: GitObjectID!) {
  updateRefs(input: { repositoryId: $id, refUpdates: [{ name: $ref, beforeOid: $at, afterOid: $to }] }) { clientMutationId }
}`;

/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {Access} access @returns {Store} */
export const createStore = (access) => {
  const { tip, optional, folder } = createApi(access);
  const { call, base, get, ask, graphql } = createClient(access);
  const { wait = sleep } = access;
  const [owner] = access.repo.split("/");

  return {
    tip,
    optional,
    folder,
    wait,

    async pullsBehind(commits) {
      if (!commits.every(isCommit)) throw new ApiError("one of the commits has no valid name", 0);
      /** @type {Merged[][]} */
      const found = [];
      for (let i = 0; i < commits.length; i += AT_ONCE) {
        const some = commits.slice(i, i + AT_ONCE);
        const answer = await ask(behind(some));
        if (!answer) throw new ApiError("GitHub did not say which pull requests were merged", 0);
        for (const n of some.keys()) {
          const commit = answer[`c${n}`];
          const pulls = isObject(commit) ? commit.associatedPullRequests : undefined;
          found.push(isObject(pulls) && Array.isArray(pulls.nodes) ? pulls.nodes.map(parseMerged) : []);
        }
      }
      return found;
    },

    async pull(number) {
      const answer = await ask(ONE, { number });
      return answer?.pullRequest ? parseMerged(answer.pullRequest) : null;
    },

    async add(path, text, message, branch) {
      const body = { message, content: Buffer.from(text).toString("base64"), branch };
      try {
        await call("PUT", `${base}/contents/${encoded(path)}`, { body });
        return { result: "added" };
      } catch (error) {
        if (!(error instanceof ApiError) || ![403, 404, 409, 422].includes(error.status)) throw error;
        const { reason, status } = error;
        // only these words mean that somebody else was faster; anything unknown is a refusal
        if (status === 409 && /\bis at\b.*\bbut expected\b/.test(reason)) return { result: "moved" };
        if (status === 404) return { result: "gone" };
        if (status === 422 && /"sha" wasn't supplied/.test(reason)) return { result: "exists" };
        return { result: "refused", reason: reason || error.message };
      }
    },

    async branch(name) {
      try {
        return await tip(name);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },

    async createBranch(name, sha) {
      try {
        await call("POST", `${base}/git/refs`, { body: { ref: `refs/heads/${name}`, sha } });
        return true;
      } catch (error) {
        // another run has just created it
        if (error instanceof ApiError && error.status === 422 && /already exists/i.test(error.reason)) return false;
        throw error;
      }
    },

    async removeBranch(name, sha) {
      const id = (await ask(ID))?.id;
      if (typeof id !== "string") throw new ApiError("GitHub did not name the repository", 0);
      const variables = { id, ref: `refs/heads/${name}`, at: sha, to: NOWHERE };
      const answer = await (await call("POST", "/graphql", { body: { query: REMOVE, variables }, to: graphql })).json();
      // an error means that the branch has moved, so it holds something new
      return isObject(answer) && !answer.errors;
    },

    async openPull(head, into) {
      const query = new URLSearchParams({ state: "open", head: `${owner}:${head}`, base: into });
      const some = await get(`/pulls?${query}`);
      if (!Array.isArray(some)) throw new ApiError("GitHub sent something other than a list of pull requests", 0);
      const number = isObject(some[0]) ? some[0].number : undefined;
      return typeof number === "number" ? number : null;
    },

    async createPull(pull) {
      try {
        await call("POST", `${base}/pulls`, { body: pull });
        return { result: "opened" };
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        if (error.status === 422) return { result: "refused", reason: error.reason || error.message };
        if (error.status === 403 && /not permitted to create/i.test(error.reason)) return { result: "forbidden" };
        throw error;
      }
    },
  };
};
