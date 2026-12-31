// Does an answer call for action, and has somebody dealt with it (SPEC-0011)? The gate cannot
// understand an answer. It looks for words that say that something was not tried, is missing
// or is left to do, and it misses some. docs/DETECTION.md lists them.

import { kindOfAnswer, squash } from "./answers.mjs";

const VERB = "did|do|does|have|has|had|could|can|was|were|is|are|am";
const TRY =
  "test|tr(?:y|ied)|check|measure|run|ran|look|verif|cover|compar|know|certain|sure|judged|told|open(?:ed)?|been tried|mention|decid";

/** What an answer says when there is something left to do. The text has single spaces when they look at it. */
const WORDS = new RegExp(
  [
    // "I did not test it", "it wasn't measured", "I am not entirely sure"
    `\\b(?:${VERB}) ?(?:not|n't|never)(?: \\w+){0,2} (?:${TRY})\\w*`,
    `\\bnever (?:${TRY})\\w*`,
    // "nobody would notice", "no test covers it"
    "\\b(?:nobody|no one|nothing|none|no test|no agent|no date)(?: [\\w']+){0,3} (?:notice|watch|check|cover|run|delete|set|promises|has|looks|worked)\\w*",
    "\\b(?:not|none|nothing|unfinished|there is no \\w+) (?:\\w+ ){0,3}yet\\b",
    "\\byet\\b",
    "\\b(?:should|must|has to|have to|needs? to|ought to)\\b(?! (?:stay|give|see|read) )",
    "\\bI (?:will|would)\\b",
    "\\bfrom memory\\b|\\bonly remembered\\b",
    "\\b(?:only|partly|half) (?:half|partly|tested|dealt|finished)\\b(?: (?:tested|finished)\\b)?",
    "\\b(?:is|are) missing\\b|\\bdoes nothing\\b(?: yet\\b)?|\\bstill (?:fails|overlaps|open|broken)\\b",
  ].join("|"),
  "gi",
);

const MOST = 3; // places to show from one answer

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const LINE = /^\s*(?:[-*+>]\s+)?[*_]{0,3}follow[- ]?up[*_]{0,3}\s?:[*_]{0,3}(.*)$/i;

/**
 * Take an answer apart: what it says, and the line that starts with "Follow-up:", which may
 * go on until the next empty line.
 *
 * @param {string} answer
 * @returns {{ text: string, followUp: string | null }}
 */
export const splitFollowUp = (answer) => {
  const [text, noted] = [/** @type {string[]} */ ([]), /** @type {string[]} */ ([])];
  let isFenced = false;
  let isNote = false;
  for (const line of answer.split("\n")) {
    if (FENCE.test(line)) isFenced = !isFenced;
    const start = isFenced ? undefined : LINE.exec(line)?.[1];
    isNote = start !== undefined || (isNote && !isFenced && line.trim() !== "" && !FENCE.test(line));
    if (isNote) noted.push((start ?? line).trim());
    else text.push(line);
  }
  return { text: text.join("\n").trim(), followUp: noted.length ? noted.join(" ").trim() : null };
};

/** Prose only: words inside code are not the author's. @param {string} text */
const prose = (text) => {
  let isFenced = false;
  const lines = text.split("\n").filter((line) => {
    const isMark = FENCE.test(line);
    if (isMark) isFenced = !isFenced;
    return !isMark && !isFenced;
  });
  return lines
    .join(" ")
    .replace(/`[^`]*`/g, " ` ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ");
};

/** "#58", "acme/shop#58", "GH-58", or a link to an issue in one of the usual trackers. */
const ISSUES =
  /(?<![\w&/.-])(?:[\w.-]{1,100}\/[\w.-]{1,100})?#(\d+)\b|\bGH-(\d+)\b|https?:\/\/[^\s<>()]{1,300}?\/(?:(?:pull|merge_requests)\/(\d+)|(?:issues?|browse|work_items)\/[\w-]*\d)/gi;

/** Does the text name an issue? The pull request itself is none. @param {string} text @param {number} own */
const namesIssue = (text, own) => [...text.matchAll(ISSUES)].some((m) => Number(m[1] ?? m[2] ?? m[3] ?? 0) !== own);

const ANY = { id: "", title: "", question: "", kind: "" };

/**
 * The places where the text says that something is left to do. A single word such as "yet"
 * means little alone, so it comes with its neighbours.
 *
 * @param {string} text
 */
const placesIn = (text) => {
  const found = [];
  for (const { 0: words, index } of text.matchAll(WORDS)) {
    const before = /(?:[^ ]{1,30} ){0,2}$/.exec(text.slice(Math.max(0, index - 70), index))?.[0] ?? "";
    const after =
      /^(?:[^\w ]? [^ ]{1,30}){0,2}/.exec(text.slice(index + words.length, index + words.length + 70))?.[0] ?? "";
    found.push(words.includes(" ") ? words : `${before}${words}${after}`.replace(/[.,;:]$/, ""));
    if (found.length === MOST) break;
  }
  return found;
};

/** One word such as "none" or "later" says neither what was done nor why nothing is. @param {string} followUp */
const saysEnough = (followUp) => squash(followUp).includes(" ") && kindOfAnswer(followUp, ANY) === "text";

/**
 * The words that call for action. None when there are none, or when somebody has dealt with them.
 *
 * @param {string} answer all of it, with its follow-up @param {number} own the number of the pull request
 */
export const callsForAction = (answer, own) => {
  const { text, followUp } = splitFollowUp(answer);
  const isOpen = followUp !== null && /^open\b/i.test(followUp);
  const places = isOpen ? [`Follow-up: ${followUp}`] : placesIn(prose(text));
  const isDealtWith = namesIssue(prose(answer), own) || (followUp !== null && !isOpen && saysEnough(followUp));
  return isDealtWith ? [] : places;
};
