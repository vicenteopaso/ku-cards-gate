// Which change a pipeline is looking at. Most tools say so in variables, and each has its
// own names for them. What a tool does not say is passed to the command by hand.

import { InputError } from "./event.mjs";

/** @typedef {import("../../types/index.d.ts").Change} Change */
/** @typedef {import("../../types/index.d.ts").Mode} Mode */
/** @typedef {Record<string, string | undefined>} Variables */

/** Where the settings are when the repository is not on GitHub. */
export const SETTINGS = ".ku-cards.json";

/** @type {{ number: string[], base: string, labels?: string, owner?: string }[]} */
const TOOLS = [
  // GitLab CI/CD
  {
    number: ["CI_MERGE_REQUEST_IID"],
    base: "CI_MERGE_REQUEST_TARGET_BRANCH_NAME",
    labels: "CI_MERGE_REQUEST_LABELS",
    owner: "CI_PROJECT_ROOT_NAMESPACE",
  },
  // Bitbucket Pipelines
  { number: ["BITBUCKET_PR_ID"], base: "BITBUCKET_PR_DESTINATION_BRANCH", owner: "BITBUCKET_WORKSPACE" },
  // Azure Pipelines. For code on GitHub the id is another number than the one people see
  {
    number: ["SYSTEM_PULLREQUEST_PULLREQUESTNUMBER", "SYSTEM_PULLREQUEST_PULLREQUESTID"],
    base: "SYSTEM_PULLREQUEST_TARGETBRANCH",
  },
  // Jenkins, in a multibranch pipeline
  { number: ["CHANGE_ID"], base: "CHANGE_TARGET" },
];

/** @param {string | undefined} value */
const numberOf = (value) => {
  if (!value) throw new InputError("the number of the pull request is unknown. Pass it with --number");
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new InputError("the number of the pull request is not a whole number");
  return Number(value);
};

/** The rules for names of branches, as far as they matter here. @param {string | undefined} value */
const branchOf = (value) => {
  const name = (value ?? "").replace(/^refs\/heads\//, "");
  if (!name) throw new InputError("the branch that the change goes into is unknown. Pass it with --base");
  if (/^[-/.]|\.\.|@\{|[\s~^:?*[\\\u0000-\u001f\u007f]/.test(name))
    throw new InputError("the branch that the change goes into has a name that Git does not allow");
  return name;
};

/** Null leaves it to the settings. @param {string | undefined} value @returns {Mode | null} */
const modeOf = (value) => {
  if (value === undefined) return null;
  if (value !== "block" && value !== "advise") throw new InputError('--mode must be "block" or "advise"');
  return value;
};

/**
 * @param {Variables} variables what the tool says
 * @param {Variables} options what the command was given, which comes first
 * @returns {Change}
 */
export const readChange = (variables, options) => {
  const tool = TOOLS.find((t) => t.number.some((name) => variables[name]));
  const number = tool?.number.map((name) => variables[name]).find(Boolean);
  const labels = tool?.labels && variables[tool.labels];
  return {
    number: numberOf(options.number ?? number),
    base: branchOf(options.base ?? (tool && variables[tool.base])),
    mode: modeOf(options.mode),
    configPath: options.config || SETTINGS,
    // null: this tool does not say
    labels: tool?.labels ? (labels || "").split(",").filter(Boolean) : null,
    owner: tool?.owner && variables[tool.owner],
  };
};
