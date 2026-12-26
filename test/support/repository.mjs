// Real Git repositories in a temporary folder, for the command.

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../../src/cli.mjs", import.meta.url));

/** Only what a command needs to run. Nothing of the machine that runs the tests gets in. */
const clean = {
  PATH: process.env.PATH,
  HOME: tmpdir(),
  NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

/**
 * A repository with a main branch and a change on a branch of its own.
 *
 * @param {Record<string, string | Buffer>} before the files on main
 */
export const repository = (before) => {
  const root = mkdtempSync(join(tmpdir(), "ku-git-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, env: clean, encoding: "utf8", stdio: "pipe" }).trim();
  const write = (files) => {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
  };
  const commit = (files = {}) => {
    write(files);
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", "change");
  };
  git("init", "-q", "-b", "main");
  commit(before);
  git("checkout", "-q", "-b", "change");
  return {
    root,
    git,
    commit,
    read: (path) => readFileSync(join(root, path), "utf8"),
    remove: () => rmSync(root, { recursive: true, force: true }),
    /** @param {string[]} args @param {Record<string, string>} env */
    check: (args = ["--number", "41", "--base", "main"], env = {}, cwd = root) => {
      const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env: { ...clean, ...env }, encoding: "utf8" });
      return { code: r.status, out: r.stdout, err: r.stderr };
    },
  };
};
