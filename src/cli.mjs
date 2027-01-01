// Entry point of the command, for every pipeline that is not GitHub Actions. It runs the
// same gate, reads the change with Git, and shows the result in the log and in two files.

import { run } from "./app/gate.mjs";
import { loadDeck } from "./infra/deck.mjs";
import { createRepository, findCommits } from "./infra/git.mjs";
import { fail, giveUp, print, readCommand, writeReports } from "./infra/terminal.mjs";
import { renderJUnit, renderLog } from "./ui/report.mjs";

/** @param {NonNullable<ReturnType<typeof readCommand>>} command */
const check = async ({ change, description, report }) => {
  const { number, base, mode, configPath, labels, owner } = change;
  const commits = await findCommits(base);
  const api = createRepository(commits);
  const { length: changedFiles } = await api.files(number);
  const { baseSha, headSha } = commits;
  const pullRequest = {
    number,
    body: description,
    author: null,
    labels,
    changedFiles,
    baseBranch: base,
    baseSha,
    headSha,
  };
  /** @type {string[]} */
  const said = [];
  const say = (/** @type {string} */ _, /** @type {string} */ message) => void said.push(message);
  const outcome = await run({
    event: { name: "pull_request", owner, pullRequest },
    api,
    deck: loadDeck(),
    mode,
    configPath,
    workflowPath: "",
    say: { notice: say, warning: say, error: say },
    place: description === null ? "file" : "description",
  });
  print(renderLog(outcome, { said }));
  if (report) {
    const summary = outcome.summary || `${said.join("\n")}\n`;
    writeReports(report, { "ku-cards.xml": renderJUnit(outcome, { said }), "ku-cards.md": summary });
  }
  if (outcome.failed) fail();
};

try {
  const command = readCommand();
  if (command) await check(command);
} catch (error) {
  giveUp(error);
}
