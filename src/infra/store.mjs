// The calls that keep answers as Git notes. Only the action that runs after a merge loads this
// module (ADR-0018). A note needs no branch, no pull request and no commit on the default branch.

import { isCommit, isObject, parseMerged } from "../domain/event.mjs";
import { NOTES } from "../domain/ledger.mjs";
import { ApiError, createApi, createClient } from "./github.mjs";

/** @typedef {import("../../types/index.d.ts").Merged} Merged */
/** @typedef {import("../../types/index.d.ts").Store} Store */
/** @typedef {import("./github.mjs").Access} Access */

const AT_ONCE = 50; // commits in one question

const FIELDS = "number title body url author { __typename login } merged mergeCommit { oid } baseRefName";
const ONE = `query ($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) { pullRequest(number: $number) { ${FIELDS} } }
}`;
/** @param {string[]} commits checked by the caller: they become part of the question */
const behind = (commits) => `query ($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${commits.map((sha, i) => `c${i}: object(oid: "${sha}") { ... on Commit { associatedPullRequests(first: 10) { nodes { ${FIELDS} } } } }`).join("\n    ")}
  }
}`;

/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {unknown} answer @param {string} what */
const shaIn = (answer, what) => {
  const sha = isObject(answer) ? answer.sha : undefined;
  if (!isCommit(sha)) throw new ApiError(`GitHub did not name ${what}`, 0);
  return sha;
};

/** @param {Access} access @returns {Store} */
export const createStore = (access) => {
  const { tip, optional, comments, mayWrite } = createApi(access);
  const { call, base, get, ask } = createClient(access);
  const { wait = sleep } = access;
  const ref = NOTES.replace(/^refs\//, "");

  return {
    tip,
    optional,
    comments,
    mayWrite,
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

    async notesTip() {
      try {
        const answer = await get(`/git/ref/${ref}`);
        return shaIn(isObject(answer) ? answer.object : undefined, "the newest note");
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },

    async hasNote(at, commit) {
      // with many notes, Git puts them in folders by the first two letters
      for (const path of [commit, `${commit.slice(0, 2)}/${commit.slice(2)}`])
        if ((await optional(path, at)) !== null) return true;
      return false;
    },

    async addNote(at, commit, text, message) {
      const before = at ? await get(`/git/commits/${at}`) : null;
      const baseTree = isObject(before) ? shaIn(before.tree, "the tree of the notes") : undefined;
      /** @param {string} path @param {unknown} body */
      const create = async (path, body) => (await call("POST", `${base}/git/${path}`, { body })).json();
      const entry = { path: commit, mode: "100644", type: "blob", content: text };
      const tree = shaIn(await create("trees", { base_tree: baseTree, tree: [entry] }), "the new tree");
      const sha = shaIn(await create("commits", { message, tree, parents: at ? [at] : [] }), "the new note");
      try {
        // never forced: GitHub refuses when somebody else has added a note in between
        if (at) await call("PATCH", `${base}/git/refs/${ref}`, { body: { sha, force: false } });
        else await call("POST", `${base}/git/refs`, { body: { ref: NOTES, sha } });
        return true;
      } catch (error) {
        if (error instanceof ApiError && [409, 422].includes(error.status)) return false;
        throw error;
      }
    },
  };
};
