#!/usr/bin/env node

/**
 * The gate reads a pull request in two ways: through GitHub's API (the action) and with Git
 * (the command). On the same pull request both must come to the same verdict.
 *
 * CI runs this version of the action on its own pull request, on the real GitHub, and then
 * this script runs the command on the same commits. It is the only test that notices when
 * GitHub answers differently from the stand-in in test/support/fake-github.mjs.
 *
 * The action always takes the settings of the branch that the pull request goes into. When the
 * pull request changes them, the two may look for the answers in different places, so there is
 * nothing to compare. Then only the action has to succeed, and this script says so.
 *
 * Environment:
 *   RESULT, OPEN   Outputs of the action
 *   NUMBER, BASE   Number of the pull request, and the branch it goes into
 *   GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GITHUB_API_URL, GITHUB_TOKEN   To read the comments
 *                  with the answers, as the action does. The command gets them as a description
 *
 * Exit: 0 the same, 1 different or not read
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { readReplies } from "../src/app/replies.mjs";
import { underHeading } from "../src/domain/answers.mjs";
import { parseConfig } from "../src/domain/config.mjs";
import { loadDeck } from "../src/infra/deck.mjs";
import { createApi } from "../src/infra/github.mjs";

/** The verdict that a JUnit report tells. @param {string} report */
export const verdictOf = (report) => {
  if (/<error /.test(report)) return { result: "error", open: "" };
  if (/<skipped /.test(report)) return { result: "skipped", open: "" };
  const open = [...report.matchAll(/<testcase [^>]*name="([A-Z]+-\d+) [^>]*><failure /g)].map((m) => m[1]);
  return { result: /<failure /.test(report) ? "advise" : "pass", open: open.join(",") };
};

/** What is wrong if the action could not read the pull request. @param {{ result: string }} api */
export const unread = ({ result }) =>
  ["pass", "advise", "skipped"].includes(result) ? "" : `GitHub's API could not be read: the action says "${result}"`;

/** @param {{ result: string, open: string }} api @param {{ result: string, open: string }} git */
export const compare = (api, git) => {
  if (unread(api)) return unread(api);
  const [a, b] = [api, git].map(({ result, open }) => `${result} ${open}`.trim());
  return a === b ? "" : `the action says "${a}" and the command says "${b}"`;
};

const SETTINGS = ".github/ku-cards.json";

/** The settings on a branch, or "" if it has none. @param {string} branch */
const settingsOn = (branch) => {
  const args = ["ls-tree", "-r", `origin/${branch}`, "--", SETTINGS];
  if (!execFileSync("git", args, { encoding: "utf8" })) return "";
  return execFileSync("git", ["show", `origin/${branch}:${SETTINGS}`], { encoding: "utf8" });
};

const SIGNED = { person: () => "human", agent: ({ name }) => name };

/** The answers that count on GitHub, written the way the command reads them. @param {string} settings */
const answersOn = async (number, settings) => {
  const {
    GITHUB_EVENT_PATH = "",
    GITHUB_API_URL: url = "https://api.github.com",
    GITHUB_REPOSITORY: repo = "",
    GITHUB_TOKEN: token = "",
  } = process.env;
  const deck = loadDeck();
  const config = parseConfig(settings, deck);
  const cards = [...deck.cards, ...config.custom];
  const author = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8")).pull_request.user.login;
  const { answers } = await readReplies(createApi({ url, repo, token }), { number, author }, config, cards);
  return [...answers]
    .map(([id, { text, by }]) => {
      const name = SIGNED[by.kind]?.(by);
      return `### ${id}\n\n${underHeading(text, cards)}${name ? `\n\nAnswered-by: ${name}` : ""}\n`;
    })
    .join("\n");
};

const main = async () => {
  const { RESULT = "", OPEN = "", NUMBER = "", BASE = "" } = process.env;
  const settings = readFileSync(SETTINGS, "utf8");
  if (settingsOn(BASE) !== settings) {
    const wrong = unread({ result: RESULT });
    if (wrong) {
      console.error(`compare-readers: ${wrong}`);
      process.exitCode = 1;
    } else console.log(`compare-readers: not compared, because this pull request changes ${SETTINGS}`);
    return;
  }
  const folder = mkdtempSync(join(tmpdir(), "ku-cards-"));
  try {
    const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url));
    const description = join(folder, "description.md");
    writeFileSync(description, await answersOn(Number(NUMBER), settings));
    const options = ["--number", NUMBER, "--base", BASE, "--config", SETTINGS, "--mode", "advise"];
    const files = ["--description-file", description, "--report", folder];
    execFileSync(process.execPath, [cli, ...options, ...files], { stdio: "inherit" });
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
