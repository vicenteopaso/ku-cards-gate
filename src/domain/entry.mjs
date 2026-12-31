// The file that keeps the answers of one pull request (SPEC-0008).

import { kindOfAnswer, parseAnswers, saysUnfit, underHeading } from "./answers.mjs";
import { splitFollowUp } from "./followup.mjs";
import { inert, oneLine } from "./text.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Merged} Merged */

const LONGEST_NAME = 50;

/** Lower-case letters, digits and hyphens, whatever the title holds. @param {string} title */
const slug = (title) =>
  oneLine(title, 200)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, LONGEST_NAME)
    .replace(/^-|-$/g, "");

/** @param {string} folder @param {Pick<Merged, "number" | "title">} pull */
export const entryPath = (folder, { number, title }) =>
  `${folder}/${[number, slug(title)].filter(Boolean).join("-")}.md`;

/** No text from the pull request: words such as "closes #12" have an effect in a commit. @param {number} number */
export const entryMessage = (number) => `docs: keep the answers of pull request ${number}`;

/** Did the author write something here? "n/a" is not an answer, but it was said. @param {string} answer @param {Card} card */
const isSaid = (answer, card) => ["text", "nothing", "vague"].includes(kindOfAnswer(answer, card)) || saysUnfit(answer);

/**
 * The text of the file, or null when the description answers nothing. Nothing else from the
 * description gets in.
 *
 * @param {Merged} pull @param {Card[]} cards every card that may be answered, built in or custom
 */
export const entryText = ({ number, title, body, url }, cards) => {
  const parts = [...parseAnswers(body, cards)].flatMap(([id, answer]) => {
    const card = cards.find((c) => c.id === id);
    return card && isSaid(splitFollowUp(answer).text, card)
      ? [`### ${id}: ${oneLine(card.question, 300)}\n\n${underHeading(answer, cards)}`]
      : [];
  });
  if (!parts.length) return null;
  // the number comes first, so that no title can start an answer
  const head = `# ${number}: ${inert(oneLine(title, 200))}`;
  return `${[head, `The answers of [pull request ${number}](${url}).`, ...parts].join("\n\n")}\n`;
};
