// A repository on a stand-in for GitHub after a merge: branches, pull requests with their
// comments, and Git notes made of trees, commits and a ref. It answers with the words that
// GitHub used in our trials.

import { createServer } from "node:http";

import { comment } from "./fake-github.mjs";

const REPO = "/repos/acme/shop";
const NOTES = "refs/notes/ku-cards";

/**
 * @param options.files { path: text } on the default branch at the start
 * @param options.access { login: permission } for accounts that may do more than read
 * @param options.before (request, repository) => { status, value } to answer in its place, or undefined
 */
export const fakeRepository = ({ files = {}, access = {}, before = () => undefined } = {}) => {
  let count = 0;
  const nextSha = () => (count += 1).toString(16).padStart(40, "0");
  const trees = new Map();
  const commits = new Map();
  const refs = new Map();
  const pulls = new Map();
  const comments = new Map();
  const requests = [];

  const commit = (ref, more, { number } = {}) => {
    const [tree, sha] = [nextSha(), nextSha()];
    const parent = refs.get(ref);
    trees.set(tree, { ...trees.get(commits.get(parent)?.tree), ...more });
    commits.set(sha, { tree, parents: parent ? [parent] : [], number });
    refs.set(ref, sha);
    return sha;
  };
  commit("refs/heads/main", files);

  const at = (ref) => trees.get(commits.get(refs.get(`refs/heads/${ref}`) ?? refs.get(ref) ?? ref)?.tree) ?? {};
  const asGraph = ({ number, title, body, author, merged, commit: oid, base }) => ({
    ...{ number, title, body, merged, baseRefName: base, mergeCommit: merged ? { oid } : null },
    author: author && { __typename: author.endsWith("[bot]") ? "Bot" : "User", login: author.replace("[bot]", "") },
    url: `https://github.com/acme/shop/pull/${number}`,
  });
  const push = (shas) => ({
    ref: "refs/heads/main",
    after: shas.at(-1),
    commits: shas.map((id) => ({ id })),
    repository: { default_branch: "main" },
  });

  const repository = {
    requests,
    pulls,
    commit,
    /** The notes, by commit. */
    notes: () => at(NOTES),
    /** How often the notes have changed. */
    history() {
      let n = 0;
      for (let sha = refs.get(NOTES); sha; sha = commits.get(sha).parents[0]) n += 1;
      return n;
    },
    /** Merge a pull request with these comments, and return the event of the push. */
    merge(number, { said = [], ...more } = {}) {
      const base = more.base ?? "main";
      const sha = commit(`refs/heads/${base}`, { [`src/${number}.mjs`]: "" }, { number });
      const pull = { number, title: "Export orders", body: "", author: "ana", base, merged: true, commit: sha };
      pulls.set(number, { ...pull, ...more });
      const list = typeof said === "string" ? [comment(number * 100, said)] : said;
      comments.set(number, list);
      return push([sha]);
    },
    answer(method, path, query, body) {
      const request = { method, path, body };
      requests.push(request);
      const forced = before(request, repository);
      if (forced) return forced;
      const ok = (value, status = 200) => ({ status, value });
      const no = (status, message) => ({ status, value: { message } });
      if (path === "/graphql") {
        const { query: question, variables } = body;
        const found = (repository) => ok({ data: { repository } });
        if (/associatedPullRequests/.test(question)) {
          const answers = [...question.matchAll(/(c\d+): object\(oid: "(\w+)"\)/g)].map(([, key, sha]) => {
            const number = commits.get(sha)?.number;
            return [key, { associatedPullRequests: { nodes: number ? [asGraph(pulls.get(number))] : [] } }];
          });
          return found(Object.fromEntries(answers));
        }
        const pull = pulls.get(variables.number);
        if (pull) return found({ pullRequest: asGraph(pull) });
        return ok({ data: { repository: { pullRequest: null } }, errors: [{ type: "NOT_FOUND" }] });
      }
      const ref = new RegExp(`^${REPO}/git/refs?/((?:heads|notes)/.+)$`).exec(path)?.[1];
      if (ref && method === "GET") {
        const sha = refs.get(`refs/${ref}`);
        return sha ? ok({ object: { sha } }) : no(404, "Not Found");
      }
      if (ref && method === "PATCH") {
        // not forced, so the new commit has to come after the one that is there
        if (!commits.get(body.sha).parents.includes(refs.get(`refs/${ref}`)))
          return no(422, "Update is not a fast forward");
        refs.set(`refs/${ref}`, body.sha);
        return ok({});
      }
      if (path === `${REPO}/git/refs`) {
        if (refs.has(body.ref)) return no(422, "Reference already exists");
        refs.set(body.ref, body.sha);
        return ok({}, 201);
      }
      if (path === `${REPO}/git/trees`) {
        const sha = nextSha();
        const added = Object.fromEntries(body.tree.map((e) => [e.path, e.content]));
        trees.set(sha, { ...trees.get(body.base_tree), ...added });
        return ok({ sha }, 201);
      }
      if (path === `${REPO}/git/commits`) {
        const sha = nextSha();
        commits.set(sha, body);
        return ok({ sha }, 201);
      }
      if (path.startsWith(`${REPO}/git/commits/`)) {
        const sha = path.split("/").at(-1);
        return ok({ sha, tree: { sha: commits.get(sha).tree } });
      }
      if (path.startsWith(`${REPO}/contents/`)) {
        const text = at(query.get("ref"))[decodeURIComponent(path.slice(`${REPO}/contents/`.length))];
        return text === undefined ? no(404, "Not Found") : ok(text);
      }
      const issue = new RegExp(`^${REPO}/issues/(\\d+)/comments$`).exec(path)?.[1];
      if (issue) return ok(comments.get(Number(issue)) ?? []);
      const login = /\/collaborators\/([^/]+)\/permission$/.exec(path)?.[1];
      if (login) return ok({ permission: access[login] ?? "read" });
      return no(404, `no route for ${method} ${path}`);
    },
    /** For a client in the same process. */
    async fetch(to, { method, body }) {
      const url = new URL(to);
      const { status, value } = repository.answer(method, url.pathname, url.searchParams, body && JSON.parse(body));
      return new Response(typeof value === "string" ? value : JSON.stringify(value), { status });
    },
    /** For a process of its own. */
    async listen() {
      const server = createServer(async (req, res) => {
        let text = "";
        for await (const chunk of req) text += chunk;
        const url = new URL(req.url, "http://localhost");
        const { status, value } = repository.answer(
          req.method,
          url.pathname,
          url.searchParams,
          text && JSON.parse(text),
        );
        res.writeHead(status, { "content-type": "application/json" });
        res.end(typeof value === "string" ? value : JSON.stringify(value));
      });
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      return {
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((resolve) => server.close(resolve)),
      };
    },
  };
  return repository;
};
