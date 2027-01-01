// A small stand-in for the GitHub REST API, and a runner for the real entry point.

import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const source = (name) => fileURLToPath(new URL(`../../src/${name}.mjs`, import.meta.url));

const repo = (full_name, fork = false) => ({
  full_name,
  fork,
  private: false,
  owner: { login: full_name.split("/")[0], type: "Organization" },
});

export const pullRequest = ({
  body,
  files,
  number = 41,
  author = "ana",
  labels = [],
  fork = false,
  base = "main",
  changed = files.length,
}) => ({
  action: "opened",
  number,
  pull_request: {
    url: `https://api.github.com/repos/acme/shop/pulls/${number}`,
    html_url: `https://github.com/acme/shop/pull/${number}`,
    number,
    state: "open",
    draft: false,
    title: "Add order export",
    body,
    user: { login: author, type: author.endsWith("[bot]") ? "Bot" : "User" },
    author_association: fork ? "FIRST_TIME_CONTRIBUTOR" : "MEMBER",
    labels: labels.map((name) => ({ name })),
    head: { ref: "feature/export", sha: "a".repeat(40), repo: repo(fork ? "stranger/shop" : "acme/shop", fork) },
    base: { ref: base, sha: "b".repeat(40), repo: repo("acme/shop") },
    changed_files: changed,
  },
  repository: repo("acme/shop"),
  sender: { login: author },
});

/** A comment below the pull request, as GitHub lists it. */
export const comment = (id, body, { by = "ana", bot = by.endsWith("[bot]"), app, folded } = {}) => ({
  id,
  node_id: `IC_${id}`,
  html_url: `https://github.com/acme/shop/pull/41#issuecomment-${id}`,
  user: { login: by, type: bot ? "Bot" : "User" },
  performed_via_github_app: app ? { name: app } : null,
  ...(folded && { minimized: { reason: folded } }),
  body,
});

/** What GitHub sends when somebody writes, edits or deletes a comment. */
export const commented = (written, { state = "open", isPull = true } = {}) => ({
  action: "created",
  issue: { number: 41, state, ...(isPull && { pull_request: { url: "https://api.github.com/x" } }) },
  comment: written,
  repository: repo("acme/shop"),
  sender: written.user,
});

/** The answer to a GraphQL question about what is in a folder. */
const folderOf = ({ variables }, contents) => {
  const [ref, folder] = variables.at.split(":");
  const start = `${ref[0]}:${folder ? `${folder}/` : ""}`;
  const root = {};
  for (const [key, text] of Object.entries(contents)) {
    if (!key.startsWith(start)) continue;
    const names = key.slice(start.length).split("/");
    let at = root;
    for (const name of names.slice(0, -1)) at = at[name] ??= {};
    at[names.at(-1)] = text;
  }
  const tree = (node) => ({
    entries: Object.entries(node).map(([name, v]) => ({ name, object: typeof v === "string" ? { text: v } : tree(v) })),
  });
  return Object.keys(root).length ? tree(root) : null;
};

/**
 * @param options.pull the pull request as it is now, from pullRequest()
 * @param options.files what "list pull request files" returns
 * @param options.contents { "<ref letter>:<path>": text } for the contents API. The notes are under "r"
 * @param options.fork the commit where the change left the base branch, the same one unless that moved on
 * @param options.tip the commit that the base branch points to now, "b..." like in the event unless it moved on
 * @param options.comments comments that exist before the run, from comment()
 * @param options.access { login: permission } for accounts that may do more than read
 * @param options.runs the runs of ku-cards.yml, the newest first
 * @param options.readOnly refuse to write, as for a pull request from a fork
 * @param options.answer (request) => status to force, or undefined
 */
export const fakeGitHub = async ({
  pull = {},
  files = [],
  contents = {},
  comments = [],
  access = {},
  runs = [],
  readOnly = false,
  changed = files.length,
  tip = "b".repeat(40),
  fork = "b".repeat(40),
  answer = () => undefined,
} = {}) => {
  const requests = [];
  const store = [...comments];
  const base = "/repos/acme/shop";
  const server = createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    const url = new URL(req.url, "http://localhost");
    const body = text ? JSON.parse(text) : undefined;
    const isQuestion = url.pathname === "/graphql" && !/^\s*mutation/.test(body?.query ?? "");
    const request = {
      method: req.method,
      path: url.pathname,
      page: Number(url.searchParams.get("page") ?? 1),
      auth: req.headers.authorization,
      writes: req.method !== "GET" && !isQuestion,
    };
    requests.push(request);
    const send = (status, value) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(typeof value === "string" ? value : JSON.stringify(value));
    };
    const slice = (list) => list.slice((request.page - 1) * 100, request.page * 100);
    const forced = answer(request);
    if (forced) return send(forced, { message: "forced" });
    if (request.auth !== "Bearer test-token") return send(401, { message: "Bad credentials" });
    if (request.writes && readOnly) return send(403, { message: "Resource not accessible by integration" });

    const { path } = request;
    if (path === "/graphql" && isQuestion)
      return send(200, { data: { repository: { object: folderOf(body, contents) } } });
    if (path === "/graphql") {
      const found = store.find((c) => c.node_id === body.variables.id);
      found.minimized = { reason: "resolved" };
      return send(200, { data: { minimizeComment: { minimizedComment: { isMinimized: true } } } });
    }
    if (path === `${base}/compare/${"b".repeat(40)}...${"a".repeat(40)}`)
      return send(200, { merge_base_commit: { sha: fork }, commits: [] });
    if (path.startsWith(`${base}/git/ref/heads/`)) return send(200, { object: { type: "commit", sha: tip } });
    if (path === `${base}/pulls/41`) return send(200, { ...pull, number: 41, changed_files: changed });
    if (path === `${base}/pulls/41/files`) return send(200, slice(files.slice(0, 3000)));
    if (path.startsWith(`${base}/git/trees/`)) {
      const ref = path.slice(`${base}/git/trees/`.length)[0];
      const tree = Object.keys(contents).filter((key) => key.startsWith(`${ref}:`));
      return send(200, { tree: tree.map((key) => ({ type: "blob", path: key.slice(2) })) });
    }
    if (path.startsWith(`${base}/contents/`)) {
      const file = decodeURIComponent(path.slice(`${base}/contents/`.length));
      const found = contents[`${url.searchParams.get("ref")[0]}:${file}`];
      return found === undefined ? send(404, { message: "Not Found" }) : send(200, found);
    }
    const login = /\/collaborators\/([^/]+)\/permission$/.exec(path)?.[1];
    if (login) return send(200, { permission: access[login] ?? "read" });
    if (path === `${base}/actions/workflows/ku-cards.yml/runs`) {
      const sha = url.searchParams.get("head_sha");
      return send(200, { workflow_runs: runs.filter((r) => r.head_sha === sha) });
    }
    if (/\/actions\/runs\/\d+\/(rerun|rerun-failed-jobs)$/.test(path)) return send(201, {});
    if (path === `${base}/issues/41/comments`) {
      if (request.method === "GET") return send(200, slice(store));
      const written = comment(9000 + store.length, body.body, { by: "github-actions[bot]" });
      store.push(written);
      return send(201, written);
    }
    const one = new RegExp(`^${base}/issues/comments/(\\d+)$`).exec(path);
    if (one && request.method === "PATCH") {
      const found = store.find((c) => c.id === Number(one[1]));
      found.body = body.body;
      return send(200, found);
    }
    return send(404, { message: `no route for ${path}` });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    requests,
    comments: store,
    /** What changed something, as "PATCH /issues/comments/9000". */
    writes: () =>
      requests
        .filter((q) => q.writes)
        .map((q) => (q.path === "/graphql" ? "fold" : `${q.method} ${q.path.replace(base, "")}`)),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};

/** Runs src/main.mjs, or another entry point, in its own process, with the environment the runner would give it. */
export const runAction = async (api, event, { mode, eventName = "pull_request", env = {}, entry = "main" } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "ku-gate-"));
  const at = (name, text = "") => {
    writeFileSync(join(dir, name), text);
    return join(dir, name);
  };
  const summary = at("summary.md");
  const output = at("output.txt");
  const child = spawn(process.execPath, [source(entry)], {
    env: {
      PATH: process.env.PATH,
      GITHUB_API_URL: api.url,
      GITHUB_REPOSITORY: "acme/shop",
      GITHUB_EVENT_NAME: eventName,
      GITHUB_EVENT_PATH: at("event.json", JSON.stringify(event)),
      GITHUB_WORKFLOW_REF: "acme/shop/.github/workflows/ku-cards.yml@refs/pull/41/merge",
      GITHUB_STEP_SUMMARY: summary,
      GITHUB_OUTPUT: output,
      "INPUT_GITHUB-TOKEN": "test-token",
      "INPUT_CONFIG-PATH": ".github/ku-cards.json",
      INPUT_MODE: mode ?? "",
      INPUT_WORKFLOW: "ku-cards.yml",
      // lets the coverage tool see into this process
      ...(process.env.NODE_V8_COVERAGE && { NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE }),
      ...env,
    },
  });
  let [stdout, stderr] = ["", ""];
  child.stdout.on("data", (d) => (stdout += d));
  child.stderr.on("data", (d) => (stderr += d));
  const code = await new Promise((resolve) => child.on("close", resolve));
  const result = {
    code,
    stdout,
    stderr,
    summary: readFileSync(summary, "utf8"),
    output: Object.fromEntries(
      readFileSync(output, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => l.split(/=(.*)/s).slice(0, 2)),
    ),
  };
  rmSync(dir, { recursive: true, force: true });
  return result;
};
