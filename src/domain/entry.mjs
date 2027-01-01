// The text that keeps the answers of one pull request (SPEC-0008). People read it in a
// terminal, so nothing in it is written for Markdown alone.

import { kindOfAnswer, saysUnfit, underHeading } from "./answers.mjs";
import { splitFollowUp } from "./followup.mjs";
import { oneLine } from "./text.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Merged} Merged */
/** @typedef {import("../../types/index.d.ts").Said} Said */

/** No text from the pull request: words such as "closes #12" have an effect in a commit. @param {number} number */
export const entryMessage = (number) => `docs: keep the answers of pull request ${number}`;

/** Did somebody write something here? "n/a" is not an answer, but it was said. @param {string} answer @param {Card} card */
const isSaid = (answer, card) => ["text", "nothing", "vague"].includes(kindOfAnswer(answer, card)) || saysUnfit(answer);

/** The line that says who wrote an answer, in the form that the gate reads. @param {Said} said */
const byline = ({ by, login }) => {
  const account = login ? ` (${oneLine(login, 60)})` : "";
  if (by.kind === "person") return `\n\nAnswered-by: human${account}`;
  return by.kind === "agent" ? `\n\nAnswered-by: ${oneLine(by.name, 60)}${account}` : "";
};

/**
 * The text, or null when nobody has answered anything. Nothing else from the pull request
 * gets in.
 *
 * @param {Merged} pull @param {Map<string, Said>} answers
 * @param {Card[]} cards every card that may be answered, built in or custom
 */
export const entryText = ({ number, title, url }, answers, cards) => {
  const parts = cards.flatMap((card) => {
    const said = answers.get(card.id);
    return said && isSaid(splitFollowUp(said.text).text, card)
      ? [`### ${card.id}: ${oneLine(card.question, 300)}\n\n${underHeading(said.text, cards)}${byline(said)}`]
      : [];
  });
  if (!parts.length) return null;
  // the number comes first, so that no title can start an answer. Nor may one hide what follows
  const head = `# ${number}: ${oneLine(title, 200).replaceAll("<!--", "&lt;!--")}`;
  return `${[head, `The answers of [pull request ${number}](${url}).`, ...parts].join("\n\n")}\n`;
};
