// The side of the command that touches the machine: its options, the variables of the
// pipeline, the log, the reports and the exit code.

import { lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { readChange } from "../domain/pipeline.mjs";
import { logText, oneLine, REPORT_URL } from "../domain/text.mjs";

const HELP = `Asks a change what it does not know, and checks the answers against the diff.

  node src/cli.mjs [options]        run it inside the repository, on the branch of the change

  --number <n>               number of the pull or merge request
  --base <branch>            branch that the change goes into
  --description-file <path>  its description, which holds the answers. Without this option
                             the change brings them along as a file in known-unknowns/
  --mode <mode>              "block" fails when a question is open, "advise" never does. Without
                             it, "mode" in the settings decides, and "block" is its default
  --config <path>            settings file, read from the base branch (default: .ku-cards.json)
  --report <folder>          also write ku-cards.xml (JUnit) and ku-cards.md there

GitLab, Bitbucket, Azure Pipelines and Jenkins say the number and the branch themselves.
It needs the whole history and the base branch, and talks to no server.
`;

const text = /** @type {const} */ ({ type: "string" });
const OPTIONS = { number: text, base: text, mode: text, config: text, report: text, "description-file": text };

/** @param {string} content */
export const print = (content) => void process.stdout.write(content);

/**
 * The description that the pipeline has fetched, or null when it hands over none. A file that
 * is missing must never look like a description without answers.
 *
 * @param {string | undefined} path
 */
const readDescription = (path) => {
  if (path === undefined) return null;
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    const { code = "unknown" } = /** @type {NodeJS.ErrnoException} */ (error);
    throw new Error(`the description could not be read from "${path}" (${code})`, { cause: error });
  }
};

/** The change and the options, or null when somebody only asked for help. */
export const readCommand = () => {
  const help = /** @type {const} */ ({ type: "boolean", short: "h" });
  const { values } = parseArgs({ options: { ...OPTIONS, help }, strict: true });
  if (values.help) {
    print(HELP);
    return null;
  }
  const { number, base, mode, config, report } = values;
  const description = readDescription(values["description-file"]);
  return { change: readChange(process.env, { number, base, mode, config }), description, report };
};

/**
 * Files for the pipeline to pick up. The folder is inside the change, so nothing in it is
 * followed: a link planted there must not lead the reports somewhere else.
 *
 * @param {string} folder @param {Record<string, string>} files
 */
export const writeReports = (folder, files) => {
  mkdirSync(folder, { recursive: true });
  if (lstatSync(folder).isSymbolicLink()) throw new Error("the folder for the reports is a link");
  for (const [name, content] of Object.entries(files)) {
    const path = join(folder, name);
    rmSync(path, { force: true });
    writeFileSync(path, content, { flag: "wx" });
  }
};

export const fail = () => {
  process.exitCode = 1;
};

/** The check could not start at all. @param {unknown} error */
export const giveUp = (error) => {
  const message = oneLine(error instanceof Error ? error.message : String(error), 400);
  print(logText(`KU Cards could not start: ${message}.\nIf your setup is right, please report it: ${REPORT_URL}\n`));
  fail();
};
