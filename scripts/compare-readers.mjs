#!/usr/bin/env node

/**
 * The gate reads a pull request in two ways: through GitHub's API (the action) and with Git
 * (the command). On the same pull request both must come to the same verdict.
 *
 * CI runs this version of the action on its own pull request, on the real GitHub, and then
 * this script runs the command on the same commits. It is the only test that notices when
 * GitHub answers differently from the stand-in in test/support/fake-github.mjs.
 *
 * Environment:
 *   RESULT, OPEN   Outputs of the action
 *   NUMBER, BASE   Number of the pull request, and the branch it goes into
 *
 * Exit: 0 the same, 1 different or not read
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The verdict that a JUnit report tells. @param {string} report */
export const verdictOf = (report) => {
  if (/<error /.test(report)) return { result: "error", open: "" };
  if (/<skipped /.test(report)) return { result: "skipped", open: "" };
  const open = [...report.matchAll(/<testcase [^>]*name="([A-Z]+-\d+) [^>]*><failure /g)].map((m) => m[1]);
  return { result: /<failure /.test(report) ? "advise" : "pass", open: open.join(",") };
};

/** @param {{ result: string, open: string }} api @param {{ result: string, open: string }} git */
export const compare = (api, git) => {
  if (!["pass", "advise", "skipped"].includes(api.result))
    return `GitHub's API could not be read: the action says "${api.result}"`;
  const [a, b] = [api, git].map(({ result, open }) => `${result} ${open}`.trim());
  return a === b ? "" : `the action says "${a}" and the command says "${b}"`;
};

const main = () => {
  const { RESULT = "", OPEN = "", NUMBER = "", BASE = "" } = process.env;
  const folder = mkdtempSync(join(tmpdir(), "ku-cards-"));
  try {
    const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url));
    const options = ["--number", NUMBER, "--base", BASE, "--config", ".github/ku-cards.json", "--mode", "advise"];
    execFileSync(process.execPath, [cli, ...options, "--report", folder], { stdio: "inherit" });
    const wrong = compare(
      { result: RESULT, open: OPEN },
      verdictOf(readFileSync(join(folder, "ku-cards.xml"), "utf8")),
    );
    if (wrong) {
      console.error(`compare-readers: ${wrong}`);
      process.exitCode = 1;
    } else console.log(`compare-readers: both say "${`${RESULT} ${OPEN}`.trim()}"`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
