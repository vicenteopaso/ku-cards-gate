// The few GitHub API calls the check needs. It talks to no other host. What writes to the
// repository is in store.mjs, which the check never loads.

import { isCommit, isObject, parseComments, parseFolder, parseListedFiles, parsePull } from "../domain/event.mjs";
import { NOTES } from "../domain/ledger.mjs";
import { decodeText, oneLine } from "../domain/text.mjs";

/** @typedef {import("../../types/index.d.ts").Api} Api */
/** @typedef {import("../../types/index.d.ts").Comment} Comment */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */
/** @typedef {{ url: string, graphql?: string, token: string, repo: string, fetch?: typeof globalThis.fetch, wait?: (ms: number) => Promise<void> }} Access */

export class ApiError extends Error {
  /**
   * @param {string} message @param {number} status HTTP status, or 0 when there was no answer
   * @param {string} [reason] what GitHub said about it
   */
  constructor(message, status, reason = "") {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

export const MAX_FILES = 3000; // GitHub lists no more than this for one pull request
const MAX_BYTES = 5_000_000;
const PER_PAGE = 100;
const MAX_COMMENT_PAGES = 50;

const ENTRIES = (/** @type {string} */ inside) =>
  `... on Tree { entries { name object { ... on Blob { text } ${inside} } } }`;
/** All the files of a folder in one request. One request for each file would soon reach the limit of the token. */
const FOLDER = `query ($owner: String!, $name: String!, $at: String!) {
  repository(owner: $owner, name: $name) { object(expression: $at) { ${ENTRIES(ENTRIES(ENTRIES("")))} } }
}`;

const FOLD = `mutation ($id: ID!) {
  minimizeComment(input: { subjectId: $id, classifier: RESOLVED }) { minimizedComment { isMinimized } }
}`;

/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Seconds from a "retry-after" header, or a growing pause. @param {Response | undefined} response @param {number} attempt */
const pause = (response, attempt) => {
  const asked = Number(response?.headers.get("retry-after"));
  return Math.min(asked > 0 ? asked * 1000 : 1000 * 2 ** (attempt - 1), 30_000);
};

/** The words in an answer that says no. It may have none. @param {Response} response */
const reasonIn = async (response) => {
  try {
    const answer = await response.json();
    return isObject(answer) && typeof answer.message === "string" ? oneLine(answer.message, 300) : "";
  } catch {
    return ""; // not JSON: the status has to do
  }
};

/** @param {string} path */
export const encoded = (path) => path.split("/").map(encodeURIComponent).join("/");

/** One way to ask, for everything that talks to GitHub. @param {Access} access */
export const createClient = ({
  url,
  graphql = `${url}/graphql`,
  token,
  repo,
  fetch = globalThis.fetch,
  wait = sleep,
}) => {
  /**
   * @param {string} method
   * @param {string} path
   * @param {{ body?: unknown, accept?: string, to?: string, tries?: number }} [options]
   */
  const call = async (method, path, options = {}) => {
    const { body, accept = "application/vnd.github+json", to = `${url}${path}` } = options;
    const { tries = method === "POST" ? 1 : 3 } = options; // a repeated POST could leave two comments
    for (let attempt = 1; ; attempt += 1) {
      /** @type {Response | undefined} */
      let response;
      let problem;
      try {
        response = await fetch(to, {
          method,
          headers: {
            accept,
            authorization: `Bearer ${token}`,
            "x-github-api-version": "2022-11-28",
            "user-agent": "ku-cards-gate",
            ...(body ? { "content-type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(20_000),
        });
        if (response.ok) return response;
        problem = new ApiError(
          `GitHub answered ${response.status} to ${method} ${path.split("?")[0]}`,
          response.status,
          await reasonIn(response),
        );
      } catch (error) {
        problem = new ApiError(`GitHub could not be reached (${error instanceof Error ? error.name : "unknown"})`, 0);
      }
      const { status } = problem;
      const limited = status === 429 || (status === 403 && response?.headers.get("x-ratelimit-remaining") === "0");
      const worthRepeating = status === 0 || status >= 500 || limited;
      if (attempt >= tries || !worthRepeating) throw problem;
      await wait(pause(response, attempt));
    }
  };

  const base = `/repos/${repo}`;
  /** @param {string} path @returns {Promise<unknown>} */
  const get = async (path) => (await call("GET", `${base}${path}`)).json();

  const [owner, name] = repo.split("/");
  /**
   * The answer to a GraphQL question about this repository, or null when there is none. A
   * question changes nothing, so it may be asked again.
   *
   * @param {string} query @param {Record<string, unknown>} [variables]
   */
  const ask = async (query, variables = {}) => {
    const body = { query, variables: { owner, name, ...variables } };
    const answer = await (await call("POST", "/graphql", { body, to: graphql, tries: 3 })).json();
    const data = isObject(answer) && !answer.errors && isObject(answer.data) ? answer.data : {};
    return isObject(data.repository) ? data.repository : null;
  };

  return { call, base, get, ask, graphql };
};

/** @param {Access} access @returns {Api} */
export const createApi = (access) => {
  const { call, base, get, ask, graphql } = createClient(access);

  /** @type {Api["raw"]} */
  const raw = async (path, ref) => {
    const response = await call("GET", `${base}/contents/${encoded(path)}?ref=${encodeURIComponent(ref)}`, {
      accept: "application/vnd.github.raw+json",
    });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new ApiError(`${path} is too large to read`, 0);
    return decodeText(bytes);
  };

  return {
    raw,

    pull: async (number) => parsePull(await get(`/pulls/${number}`)),

    /** File text at a commit, or null when there is no such file. */
    async optional(path, ref) {
      try {
        return await raw(path, ref);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },

    async tip(branch) {
      const answer = await get(`/git/ref/heads/${encoded(branch)}`);
      const sha = isObject(answer) && isObject(answer.object) ? answer.object.sha : undefined;
      if (!isCommit(sha)) throw new ApiError("GitHub did not say where the branch is", 0);
      return sha;
    },

    async mergeBase(base, head) {
      // from the second page on, the answer leaves out the files
      const answer = await get(`/compare/${base}...${head}?per_page=1&page=2`);
      const sha = isObject(answer) && isObject(answer.merge_base_commit) ? answer.merge_base_commit.sha : undefined;
      if (!isCommit(sha)) throw new ApiError("GitHub did not say where the change began", 0);
      return sha;
    },

    async paths(ref) {
      const answer = await get(`/git/trees/${encodeURIComponent(ref)}?recursive=1`);
      const tree = isObject(answer) && Array.isArray(answer.tree) ? answer.tree.filter(isObject) : null;
      if (!tree) throw new ApiError("GitHub did not list the files", 0);
      return tree.flatMap((e) => (e.type === "blob" && typeof e.path === "string" ? [e.path] : []));
    },

    async folder(path, ref) {
      const answer = await ask(FOLDER, { at: `${ref}:${path}` });
      if (!answer) throw new ApiError("GitHub did not list the folder", 0);
      return parseFolder(answer.object, path);
    },

    async changedFiles(number) {
      const pr = await get(`/pulls/${number}`);
      const count = isObject(pr) ? pr.changed_files : undefined;
      if (typeof count !== "number") throw new ApiError("GitHub did not say how many files changed", 0);
      return count;
    },

    async files(number) {
      /** @type {ListedFile[]} */
      const all = [];
      for (let page = 1; all.length < MAX_FILES; page += 1) {
        const some = parseListedFiles(await get(`/pulls/${number}/files?per_page=${PER_PAGE}&page=${page}`));
        all.push(...some);
        if (some.length < PER_PAGE) break;
      }
      return all;
    },

    async comments(number) {
      /** @type {Comment[]} */
      const all = [];
      for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
        const some = parseComments(await get(`/issues/${number}/comments?per_page=${PER_PAGE}&page=${page}`));
        all.push(...some);
        if (some.length < PER_PAGE) break;
      }
      return all;
    },

    async notes() {
      const answer = await ask(FOLDER, { at: `${NOTES}:` });
      if (!answer) throw new ApiError("GitHub did not list the notes", 0);
      return parseFolder(answer.object, "");
    },

    async mayWrite(login) {
      try {
        const answer = await get(`/collaborators/${encodeURIComponent(login)}/permission`);
        return isObject(answer) && (answer.permission === "admin" || answer.permission === "write");
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return false; // no such account any more
        throw error;
      }
    },

    async fold(node) {
      const answer = await (
        await call("POST", "/graphql", { body: { query: FOLD, variables: { id: node } }, to: graphql })
      ).json();
      if (!isObject(answer) || answer.errors) throw new ApiError("GitHub did not fold it", 0);
    },

    async createComment(number, body) {
      await call("POST", `${base}/issues/${number}/comments`, { body: { body } });
    },

    async updateComment(id, body) {
      await call("PATCH", `${base}/issues/comments/${id}`, { body: { body } });
    },
  };
};
