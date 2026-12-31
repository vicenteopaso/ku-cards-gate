// The result for pipelines that have no comment to write in: text for the log, and a JUnit
// file, which GitLab, Jenkins, CircleCI, Azure DevOps and Bitbucket all know how to show.

import { logText, oneLine, REPORT_URL, xml } from "../domain/text.mjs";
import {
  explain,
  explainLedger,
  FOLLOW_UPS,
  followUpMessage,
  headline,
  howToAnswer,
  plainText,
  waysToFollowUp,
  whatCalls,
  whatIsKept,
} from "./comment.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Judged} Judged */
/** @typedef {import("../../types/index.d.ts").Mode} Mode */
/** @typedef {import("../../types/index.d.ts").Outcome} Outcome */

const NAME = "KU Cards";
const HONEST =
  "This check sees that each question has an answer. It cannot see whether the answer is true. That part is for the reviewer.";

/** Our own sentences are written for a comment. A log shows no formatting. @param {string} text */
const unformatted = (text) => text.replace(/\*\*|`/g, "");

/** @param {Card} card */
const asked = (card) => `${card.id} ${oneLine(card.question, 300)}`;

/** @param {Judged} judged */
const how = ({ result, ledger, place }) => unformatted(howToAnswer(result.open[0]?.card.id ?? "", place, ledger));

/** @param {Outcome} outcome @param {{ mode: Mode, said: string[] }} about said: the messages of the run */
export const renderLog = ({ judged }, { mode, said }) => {
  if (!judged) return `${logText(said.map((s) => `${NAME}: ${s}`).join("\n"))}\n`;
  const { result, ledger, notes, place, waits } = judged;
  const parts = [`${NAME}: ${unformatted(headline(result))}`];
  if (result.followUps.length) {
    const isAwaited = waits.length > 0 && mode === "block";
    const rows = result.followUps.map((row) => `  ${unformatted(whatCalls(row, plainText, isAwaited))}`);
    parts.push([`${FOLLOW_UPS}:`, ...rows].join("\n"), ...waysToFollowUp(isAwaited).map(unformatted));
  }
  for (const n of notes) parts.push(`Note: ${n}`);
  for (const row of result.open) parts.push(`  ${asked(row.card)}\n  ${explain(row, plainText, { places: true })}`);
  if (result.open.length) {
    parts.push(`${how(judged)}${mode === "advise" ? " It only advises and does not block." : ""}`);
  }
  for (const p of ledger?.problems ?? []) parts.push(`Ledger: ${explainLedger(p, plainText)}`);
  if (ledger && !ledger.problems.length) parts.push(...whatIsKept(ledger, place).map(unformatted));
  if (result.suggestion)
    parts.push(`A question you could ask the author (optional, not checked):\n  ${asked(result.suggestion)}`);
  if (result.beforeRelease) parts.push(`Before it ships:\n  ${asked(result.beforeRelease)}`);
  parts.push(`${HONEST}\nIf the check itself is wrong, tell its makers: ${REPORT_URL}`);
  return `${logText(parts.join("\n\n"))}\n`;
};

/** @param {string} name @param {string} [inside] */
const testCase = (name, inside = "") => `    <testcase classname="${NAME}" name="${xml(name)}">${inside}</testcase>`;

/** @param {"failure" | "error" | "skipped"} kind @param {string} message @param {string} [more] */
const problem = (kind, message, more = "") =>
  `<${kind} message="${xml(message)}">${xml(more ? `${message}\n\n${more}` : message)}</${kind}>`;

/** @param {Outcome} outcome @param {{ said: string[] }} about */
export const renderJUnit = ({ judged, result: end }, { said }) => {
  /** @type {string[]} */
  const cases = [];
  if (judged) {
    const { result, ledger, waits } = judged;
    for (const row of result.open)
      cases.push(testCase(asked(row.card), problem("failure", explain(row, plainText, { places: true }), how(judged))));
    for (const p of ledger?.problems ?? [])
      cases.push(testCase(`Ledger: ${plainText(p.path, 120)}`, problem("failure", explainLedger(p, plainText))));
    for (const row of result.answered) {
      const shown = `<system-out>${xml(oneLine(row.answer, 600))}</system-out>`;
      cases.push(testCase(asked(row.card), waits.includes(row) ? problem("failure", followUpMessage(row)) : shown));
    }
  }
  const why = oneLine(said.at(-1), 400);
  if (!cases.length) {
    if (end === "error") cases.push(testCase("Read the change", problem("error", why)));
    else cases.push(testCase("Questions for this change", problem("skipped", why || "No question applies.")));
  }
  const count = (/** @type {string} */ kind) => cases.filter((c) => c.includes(`<${kind} `)).length;
  const counts = `tests="${cases.length}" failures="${count("failure")}" errors="${count("error")}" skipped="${count("skipped")}"`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites>\n  <testsuite name="${NAME}" ${counts}>\n${cases.join("\n")}\n  </testsuite>\n</testsuites>\n`;
};
