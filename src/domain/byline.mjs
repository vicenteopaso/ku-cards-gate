// Who wrote an answer. The account says a part of it, and a line such as "Answered-by: Claude"
// says the rest. A person's account proves nothing: an agent may well use it (ADR-0017).

import { oneLine } from "./text.mjs";

/** @typedef {import("../../types/index.d.ts").Comment} Comment */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Wanted} Wanted */
/** @typedef {import("../../types/index.d.ts").Writer} Writer */

/** The line, wherever it stands. */
const LINE = /^[ \t]{0,3}[*_]{0,2}answered[- ]by[*_]{0,2}[ \t]*:[*_]{0,2}[ \t]*(.*)$/gim;
/** What tools add below a text that an agent wrote. */
const ROBOT = /^\s{0,3}\u{1F916}\s*(.*)$/mu;
const PERSON = /^(?:an?\s+)?(?:human|person)(?:\s*[,(].*)?$/i;

/** The name in "[Claude](https://...)" or "Generated with [Claude Code](https://...)". @param {string} text */
const nameIn = (text) => oneLine((/\[([^\]]+)\]/.exec(text)?.[1] ?? text).replace(/[*_`]+|\.$/g, ""), 60);

/**
 * What a text says about its writer, or null when it says nothing. The last line counts.
 *
 * @param {string} text @returns {Writer | null}
 */
export const bylineOf = (text) => {
  const name = nameIn([...text.matchAll(LINE)].at(-1)?.[1] ?? "");
  if (PERSON.test(name)) return { kind: "person" };
  if (name) return { kind: "agent", name };
  const robot = ROBOT.exec(text);
  return robot ? { kind: "agent", name: /\[/.test(robot[1] ?? "") ? nameIn(robot[1] ?? "") : "an agent" } : null;
};

/** The text without that line, which is not part of the answer. @param {string} text */
export const withoutByline = (text) => text.replace(LINE, "");

/**
 * The account goes first: what a bot or an app posts was not written by a person, whatever it says.
 *
 * @param {Pick<Comment, "isBot" | "app" | "login">} comment @param {Writer | null} byline
 * @returns {Writer}
 */
export const writerOf = ({ isBot, app, login }, byline) => {
  if (!isBot && !app) return byline ?? { kind: "unsaid" };
  const name = byline?.kind === "agent" ? byline.name : undefined;
  return { kind: "agent", name: name ?? app ?? login.replace(/\[bot\]$/, "") };
};

/** Who has to answer a card. @param {Config} config @param {string} id @returns {Wanted} */
export const wantedFor = ({ answeredBy }, id) => answeredBy.cards[id] ?? answeredBy.all;

/** @param {Writer} by @param {Wanted} wanted */
export const suits = ({ kind }, wanted) => wanted === "either" || kind === (wanted === "human" ? "person" : "agent");
