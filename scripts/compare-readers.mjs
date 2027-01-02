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
 * Some pull requests are skipped for their author or a label, such as those of Dependabot. The
 * command cannot know either, so here the settings say whether the action had to skip.
 *
 * Environment:
 *   RESULT, OPEN   Outputs of the action
 *   NUMBER, BASE   Number of the pull request, and the branch it goes into
 *   GITHUB_REPOSITORY, GITHUB_API_URL, GITHUB_TOKEN   To read the pull request and the comments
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
import { parseConfig, reasonToSkip } from "../src/domain/config.mjs";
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

/** The answers that count on GitHub, written the way the command reads them. */
const answersOn = async (api, pull, config, cards) => {
  const { answers } = await readReplies(api, pull, config, cards);
  return [...answers]
    .map(([id, { text, by }]) => {
      const name = SIGNED[by.kind]?.(by);
      return `### ${id}\n\n${underHeading(text, cards)}${name ? `\n\nAnswered-by: ${name}` : ""}\n`;
    })
    .join("\n");
};

/** What the command says about the same commits. @param {string} base @param {number} number @param {string} answers */
const askCommand = (base, number, answers) => {
  const folder = mkdtempSync(join(tmpdir(), "ku-cards-"));
  try {
    const cli = fileURLToPath(new URL("../src/cli.mjs", import.meta.url));
    const description = join(folder, "description.md");
    writeFileSync(description, answers);
    const options = ["--number", String(number), "--base", base, "--config", SETTINGS, "--mode", "advise"];
    const files = ["--description-file", description, "--report", folder];
    execFileSync(process.execPath, [cli, ...options, ...files], { stdio: "inherit" });
    return verdictOf(readFileSync(join(folder, "ku-cards.xml"), "utf8"));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

/** @param {string} wrong what is wrong, or "" @param {string} fine what to say when nothing is */
const finish = (wrong, fine) => {
  if (!wrong) return console.log(`compare-readers: ${fine}`);
  console.error(`compare-readers: ${wrong}`);
  process.exitCode = 1;
};

const main = async () => {
  const { RESULT = "", OPEN = "", NUMBER = "", BASE = "" } = process.env;
  const {
    GITHUB_API_URL: url = "https://api.github.com",
    GITHUB_REPOSITORY: repo = "",
    GITHUB_TOKEN: token = "",
  } = process.env;
  const action = { result: RESULT, open: OPEN };
  const settings = readFileSync(SETTINGS, "utf8");
  if (settingsOn(BASE) !== settings)
    return finish(unread(action), `not compared, because this pull request changes ${SETTINGS}`);

  const deck = loadDeck();
  const config = parseConfig(settings, deck);
  const api = createApi({ url, repo, token });
  const pull = await api.pull(Number(NUMBER));
  if (reasonToSkip(config, pull)) {
    const wrong = RESULT === "skipped" ? "" : `the settings skip this pull request, but the action says "${RESULT}"`;
    return finish(wrong, "the action skips this pull request, as the settings say");
  }
  const answers = await answersOn(api, pull, config, [...deck.cards, ...config.custom]);
  return finish(compare(action, askCommand(BASE, pull.number, answers)), `both say "${`${RESULT} ${OPEN}`.trim()}"`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
