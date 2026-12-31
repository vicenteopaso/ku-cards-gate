// A repository on a stand-in for GitHub that takes files, branches and pull requests. It
// answers with the words that GitHub used in our trials, or that others have reported.

import { createServer } from "node:http";

const REPO = "/repos/acme/shop";
const BRANCH = /associatedPullRequests/;

/**
 * @param options.files { path: text } on the default branch at the start
 * @param options.isProtected the default branch refuses direct commits
 * @param options.mayOpen the setting that lets workflows open pull requests
 * @param options.before (request, repository) => { status, value } to answer in its place, or undefined
 */
export const fakeRepository = ({ files = {}, isProtected = false, mayOpen = true, before = () => undefined } = {}) => {
  let count = 0;
  const nextSha = () => (count += 1).toString(16).padStart(40, "0");
  const commits = new Map();
  const branches = new Map();
  const pulls = new Map();
  const requests = [];
  const messages = [];

  const commit = (branch, more, { message = "", number } = {}) => {
    const sha = nextSha();
    commits.set(sha, { files: { ...commits.get(branches.get(branch))?.files, ...more }, number });
    branches.set(branch, sha);
    messages.push(message);
    return sha;
  };
  commit("main", files);

  const at = (ref) => commits.get(branches.get(ref) ?? ref)?.files ?? {};
  const openFrom = (head) => [...pulls.values()].find((p) => p.head === head && !p.merged && !p.closed);
  const asGraph = ({ number, title, body, merged, base, head }) => ({
    ...{ number, title, body, merged, baseRefName: base, headRefName: head },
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
    messages,
    branches,
    pulls,
    commit,
    /** The files on a branch. */
    files: at,
    /** Merge a pull request, and return the event of the push. */
    merge(number, { title = "Export orders", body = "", files: more, base = "main", head = "feature" } = {}) {
      const pull = pulls.get(number) ?? { number, title, body, base, head };
      const brought = more ?? (pulls.has(number) ? at(pull.head) : { [`src/${number}.mjs`]: "" });
      pulls.set(number, { ...pull, merged: true });
      return push([commit(pull.base, brought, { number })]);
    },
    openFrom,
    answer(method, path, query, body) {
      const request = { method, path, body };
      requests.push(request);
      const forced = before(request, repository);
      if (forced) return forced;
      const no = (status, message) => ({ status, value: { message } });
      if (path === "/graphql") {
        const { query: question, variables } = body;
        const found = (repository) => ({ status: 200, value: { data: { repository } } });
        if (BRANCH.test(question)) {
          const answers = [...question.matchAll(/(c\d+): object\(oid: "(\w+)"\)/g)].map(([, key, sha]) => {
            const number = commits.get(sha)?.number;
            const nodes = number ? [asGraph(pulls.get(number))] : [];
            return [key, { associatedPullRequests: { nodes } }];
          });
          return found(Object.fromEntries(answers));
        }
        if (/pullRequest\(/.test(question)) {
          const pull = pulls.get(variables.number);
          if (pull) return found({ pullRequest: asGraph(pull) });
          return {
            status: 200,
            value: { data: { repository: { pullRequest: null } }, errors: [{ type: "NOT_FOUND" }] },
          };
        }
        if (/updateRefs/.test(question)) {
          const name = variables.ref.replace("refs/heads/", "");
          if (branches.get(name) !== variables.at) return { status: 200, value: { errors: [{ message: "stale" }] } };
          branches.delete(name);
          return { status: 200, value: { data: { updateRefs: { clientMutationId: null } } } };
        }
        if (/\{ id \}/.test(question)) return found({ id: "R_1" });
        const [ref, folder] = variables.at.split(":");
        const entries = Object.entries(at(ref)).filter(([p]) => p.startsWith(`${folder}/`));
        const tree = { entries: entries.map(([p, text]) => ({ name: p.slice(folder.length + 1), object: { text } })) };
        return found({ object: entries.length ? tree : null });
      }
      const ref = path.startsWith(`${REPO}/git/ref/heads/`) && path.slice(`${REPO}/git/ref/heads/`.length);
      if (ref) {
        const sha = branches.get(ref);
        return sha ? { status: 200, value: { object: { sha } } } : no(404, "Not Found");
      }
      if (path === `${REPO}/git/refs`) {
        const name = body.ref.replace("refs/heads/", "");
        if (branches.has(name)) return no(422, "Reference already exists");
        branches.set(name, body.sha);
        return { status: 201, value: {} };
      }
      if (path.startsWith(`${REPO}/contents/`)) {
        const file = decodeURIComponent(path.slice(`${REPO}/contents/`.length));
        if (method === "GET") {
          const text = at(query.get("ref"))[file];
          return text === undefined ? no(404, "Not Found") : { status: 200, value: text };
        }
        if (!branches.has(body.branch)) return no(404, `Branch ${body.branch} not found`);
        if (isProtected && body.branch === "main")
          return no(409, "Repository rule violations found\n\nChanges must be made through a pull request.");
        if (file in at(body.branch)) return no(422, 'Invalid request.\n\n"sha" wasn\'t supplied.');
        const text = Buffer.from(body.content, "base64").toString("utf8");
        commit(body.branch, { [file]: text }, { message: body.message });
        return { status: 201, value: {} };
      }
      if (path === `${REPO}/pulls` && method === "GET") {
        const pull = openFrom(query.get("head").replace("acme:", ""));
        return { status: 200, value: pull ? [{ number: pull.number }] : [] };
      }
      if (path === `${REPO}/pulls`) {
        if (!mayOpen) return no(403, "GitHub Actions is not permitted to create or approve pull requests.");
        if (openFrom(body.head)) return no(422, "Validation Failed");
        const news = Object.keys(at(body.head)).filter((p) => !(p in at(body.base)));
        if (!news.length) return no(422, "Validation Failed");
        const number = 1000 + pulls.size;
        pulls.set(number, { ...body, number, merged: false });
        return { status: 201, value: { number } };
      }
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
