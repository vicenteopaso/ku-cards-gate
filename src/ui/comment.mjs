// The comment, the same text for the job summary, and the message of a failing check.

import { splitFollowUp } from "../domain/followup.mjs";
import { MUST_NAME } from "../domain/judge.mjs";
import { code, inert, oneLine, quote, REPORT_URL } from "../domain/text.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../types/index.d.ts").Judgement} Judgement */
/** @typedef {import("../../types/index.d.ts").LedgerPart} LedgerPart */
/** @typedef {import("../../types/index.d.ts").Mode} Mode */
/** @typedef {import("../../types/index.d.ts").Place} Place */
/** @typedef {import("../../types/index.d.ts").Row} Row */
/** @typedef {{ deck: Deck, config: Config, result: Judgement, mode: Mode, notes?: string[], ledger?: LedgerPart, place?: Place, waits?: Row[] }} CommentInput */
/** @typedef {(text: string, max?: number) => string} Show prints one name, as code or as plain text */

export const MARKER = "<!-- ku-cards-gate -->";
const TITLE = "## Known unknowns for this PR";
const MAX_IMAGES = 3; // more would push the text off the screen
const MAX_NAMES = MUST_NAME;

/** @param {Deck} deck @param {{ files?: { png: string } }} card */
const imageUrl = (deck, card) =>
  `${deck.repository.replace("https://github.com/", "https://raw.githubusercontent.com/")}/${deck.tag}/${card.files?.png}`;

/** @param {Deck} deck @param {Card} card */
const cardUrl = (deck, card) => `${deck.repository}/blob/${deck.tag}/${card.source}`;

/** @param {number} n @param {string} one */
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** @param {string[]} items */
const list = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items.join(""));

/** Groups findings by what they do: "adds a and b, and calls c". @param {Finding[]} findings @param {Show} show */
const describe = (findings, show, { places = false } = {}) => {
  /** @type {Map<string, string[]>} */
  const groups = new Map();
  const shown = findings.slice(0, MAX_NAMES);
  for (const f of shown) {
    const at = places && f.path ? ` (${show(`${f.path}${f.line ? `:${f.line}` : ""}`, 120)})` : "";
    groups.set(f.does, [...(groups.get(f.does) ?? []), `${show(f.name)}${at}`]);
  }
  const text = list([...groups].map(([does, names]) => `${does} ${list(names)}`));
  const rest = findings.length - shown.length;
  return rest ? `${text} (and ${rest} more)` : text;
};

/** A name in plain text, in quotes when it has spaces and would run into the sentence. @type {Show} */
export const plainText = (s, max) => {
  const text = oneLine(s, max);
  return /\s/.test(text) && !text.startsWith('"') ? `"${text}"` : text;
};

/** Why a shuffle asks this question here. @param {Row["dealt"]} dealt */
const howDealt = (dealt) => {
  if (dealt?.how === "instead") return `Dealt because ${dealt.of} had nothing to say. `;
  return dealt?.how === "drawn" ? "Drawn for this pull request. " : "";
};

/** What is wrong with an open card, and what to do. @param {Row} row @param {Show} show @param {{ places?: boolean }} [options] */
export const explain = ({ status, findings, dealt, keptIn = "", unnamed = [] }, show, options) => {
  const diff = (/** @type {Finding[]} */ f) => `the diff ${describe(f, show, options)}`;
  const upper = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
  const why = findings.length ? `${upper(diff(findings))}. ` : howDealt(dealt);
  switch (status) {
    case "missing":
      return `${why}There is no answer yet.`;
    case "placeholder":
      return `${why}The answer is a placeholder.`;
    case "copied":
      return `${why}The answer repeats the card or its example.`;
    case "repeated":
      return `${why}The ledger already has this answer, word for word, in ${show(keptIn, 120)}. Write what is true for this change.`;
    case "vague":
      return !findings.length
        ? `${why}One word is not enough here. Write a sentence, even if it is that you do not know.`
        : `${why}One word is not enough here.`;
    case "contradicted":
      return `The answer says nothing, but ${diff(unnamed)}.`;
    default: {
      const enough = findings.length > MAX_NAMES ? ` Name at least ${MAX_NAMES} of the ${findings.length}.` : "";
      return `${upper(diff(unnamed))}, and the answer does not name ${unnamed.length === 1 ? "it" : "them"}.${enough}`;
    }
  }
};

/** @param {Row} row @param {{ chars: number, where?: string }} options */
const answeredBlock = ({ card, answer, findings, nothing, unfit }, { chars, where }) => {
  const seen = findings.length
    ? `. In the diff: ${findings
        .slice(0, MAX_NAMES)
        .map((f) => code(f.name))
        .join(", ")}${findings.length > MAX_NAMES ? ` and ${findings.length - MAX_NAMES} more` : ""}`
    : "";
  // "Nothing" with a follow-up is more than nothing
  const plain = nothing && splitFollowUp(answer ?? "").followUp === null;
  return `**${inert(card.question)}** <sub>${card.id}${seen}</sub>\n${plain ? `> ${unfit ? "Does not apply" : "Nothing"}.` : quote(answer ?? "", { chars, where })}`;
};

/** @param {Row} row */
const openText = (row) => `**${row.card.id}: ${inert(row.card.question)}**\n\n${explain(row, code, { places: true })}`;

/** The first open cards with their picture, the others as text. The text alone says everything. @param {Row[]} open @param {{ deck: Deck, images: boolean }} options */
const openBlocks = (open, { deck, images }) => {
  const pictured = images ? open.filter((r) => r.card.files).slice(0, MAX_IMAGES) : [];
  const rows = pictured.map((row) => {
    const { card } = row;
    const picture = `<a href="${cardUrl(deck, card)}"><img src="${imageUrl(deck, card)}" width="160" alt="Card ${card.id}"></a>`;
    return `<tr><td width="186">${picture}</td><td>\n\n${openText(row)}\n\n</td></tr>`;
  });
  const table = rows.length ? [`<table>\n${rows.join("\n")}\n</table>`] : [];
  return [...table, ...open.filter((r) => !pictured.includes(r)).map(openText)];
};

/** @param {Judgement} result */
export const headline = ({ answered, open, followUps }) => {
  const asked = answered.filter((r) => !r.extra).length;
  const extra = answered.length - asked;
  const calls = followUps.length;
  const more = [
    extra ? ` ${plural(extra, "more answer")} ${extra === 1 ? "was" : "were"} not asked for.` : "",
    calls ? ` **${plural(calls, "answer")} ${calls === 1 ? "calls" : "call"} for action.**` : "",
  ].join("");
  const total = asked + open.length;
  if (!total) return `No card applies to this pull request.${more}`;
  if (!open.length)
    return `${total === 1 ? "The question is answered." : `All ${total} questions are answered.`}${more}`;
  return `${asked} of ${plural(total, "question")} answered. Still open: ${list(open.map((r) => `**${r.card.id}**`))}.${more}`;
};

export const FOLLOW_UPS = "Call for action";

/** What an author can do about an answer that calls for action. The text for authors says the same. */
export const WAYS = `1. Change it in this pull request, and correct the answer.
2. Open an issue, and link it below the answer, such as \`Follow-up: #58\`.
3. Say below the answer why it can stay, such as \`Follow-up: none, the button is hidden until it works.\`

Not yours to decide? Write \`Follow-up: open\` and who decides. Then it stays at the top until somebody has.`;

/** What the gate saw in one answer. @param {Row} row @param {Show} show @param {boolean} isAwaited does the check wait for the others? */
export const whatCalls = ({ card, calls, extra }, show, isAwaited) =>
  `**${card.id}**: ${list((calls ?? []).map((words) => show(words, 120)))}${isAwaited && extra ? " (nobody asked for this answer, so the check does not wait for it)" : ""}`;

/** What to do with answers that call for action. @param {boolean} isAwaited does the check wait for it? */
export const waysToFollowUp = (isAwaited) => [
  `The words above say that something was not tried, is missing or is left to do, and nothing says what happens with it. ${isAwaited ? "The check fails until each one is dealt with." : "The check does not wait for this, so please look at it before the merge."} For each one, do one of these:`,
  WAYS,
];

/** One line for the check itself. @param {Row} row */
export const followUpMessage = ({ card, calls }) =>
  `${card.id} ${oneLine(card.title)}: The answer calls for action (${list((calls ?? []).map((words) => `"${oneLine(words, 120)}"`))}), and nothing says what happens with it. Change it in this pull request, open an issue and link it, or say why it can stay: "Follow-up: none, ..."`;

/** What the ledger cannot take, in one sentence. @param {LedgerPart["problems"][number]} p @param {Show} show */
export const explainLedger = ({ path, problem, restore }, show) => {
  if (problem === "secret") {
    const [where, shown] = path ? [show(path, 120), "the branch"] : ["The description", "this page"];
    return `${where} holds what looks like a key or a password, and the answers are kept for good. Take it out before the merge, and replace that key: ${shown} has already shown it.`;
  }
  // a revert removes the entry that came with the change, and this is how to get it back
  const back = restore ? ` To bring it back, run ${show(restore, 300)} and commit.` : "";
  return `${show(path, 120)} is already in the ledger and must stay as it is, also when the change is reverted.${back} To correct it, say so in a new entry.`;
};

/** One line for the check itself. @param {LedgerPart["problems"][number]} p */
export const ledgerMessage = (p) => `Ledger: ${explainLedger(p, plainText)}`;

/** Where to write an answer, and what starts the check again. @param {string} id @param {Place} place @param {LedgerPart | undefined} ledger */
export const howToAnswer = (id, place, ledger) => {
  const under = `under a heading such as \`### ${id}\``;
  if (place === "description")
    return `To answer, edit the description of this pull request and write ${under}. The check then runs again.`;
  if (place === "description, then run again")
    return `To answer, edit the description and write ${under}. Then run this job again: the edit alone starts nothing.`;
  const [entry] = ledger?.entries ?? [];
  const add = `add a file such as ${code(`${ledger?.folder}/${ledger?.number}-short-name.md`, 120)} to`;
  const file = entry ? `edit ${code(entry, 120)} on` : add;
  return `To answer, ${file} this branch and write ${under}. Then push, and the check runs again. The answers are merged with the change and stay in the repository.`;
};

const SECOND_WORKFLOW = "https://github.com/vicenteopaso/ku-cards-gate#keep-the-answers";

/** What becomes of the answers after the merge. @param {LedgerPart} ledger @param {Place} place */
export const whatIsKept = ({ folder, entries, saved }, place) => {
  const said = [];
  if (entries.length) said.push(`Kept in the ledger: ${list(entries.map((path) => code(path, 120)))}.`);
  if (saved) {
    said.push(
      `After the merge, the answers in the description stay in the repository, in ${code(folder, 120)}. Leave out keys, passwords and personal data.`,
    );
  } else if (saved === false && place === "description" && !entries.length) {
    said.push(
      `**These answers will not be kept.** The ledger is on, but no workflow on the base branch saves them after the merge. [Add the second workflow](${SECOND_WORKFLOW}).`,
    );
  } else if (saved === false && place === "description, then run again" && !entries.length) {
    said.push(
      `**These answers will not be kept.** The ledger is on, but outside GitHub nothing saves the description yet. To keep an answer, add it as a file in ${code(folder, 120)}.`,
    );
  }
  return said;
};

/** @param {Deck} deck */
const footer = (deck) =>
  `<sub>This check sees that each question has an answer and that the answer names what the diff contains. It cannot see whether the answer is true. That part is for the reviewer. If the check itself is wrong, [tell its makers](${REPORT_URL}). [${deck.name}](${deck.repository}/tree/${deck.tag}) ${deck.version} by ${deck.author}, ${deck.licence.name}.</sub>`;

const MAX_COMMENT = 60_000; // GitHub refuses more than 65,536 characters

/** @param {CommentInput} input */
export const renderComment = (input) => {
  const sizes = [600, 200, 60].map((chars) => () => render(input, chars));
  let text = "";
  for (const size of sizes) {
    text = size();
    if (text.length <= MAX_COMMENT) return text;
  }
  return text;
};

/** @param {CommentInput} input @param {number} chars */
const render = ({ deck, config, result, mode, notes = [], ledger, place = "description", waits = [] }, chars) => {
  const { answered, open, followUps, suggestion, beforeRelease } = result;
  const parts = [MARKER, TITLE, headline(result)];
  if (followUps.length) {
    const isAwaited = waits.length > 0 && mode === "block";
    parts.push(`### ${FOLLOW_UPS}`, followUps.map((row) => `- ${whatCalls(row, code, isAwaited)}`).join("\n"));
    parts.push(...waysToFollowUp(isAwaited));
    if (answered.length) parts.push("### The answers");
  }
  for (const n of notes) parts.push(`**Note:** ${n}`);
  // answers with something in them first: that is what a reviewer came for
  // and those nobody asked for last
  const rank = (/** @type {Row} */ r) => (r.extra ? 2 : Number(Boolean(r.nothing)));
  const order = [...answered].sort((a, b) => rank(a) - rank(b));
  const where = place === "file" ? "in the ledger" : undefined;
  parts.push(...order.map((row) => answeredBlock(row, { chars, where })));
  if (open.length) {
    parts.push("### Still open");
    parts.push(...openBlocks(open, { deck, images: config.images }));
    parts.push(
      `${howToAnswer(open[0]?.card.id ?? "", place, ledger)}${mode === "advise" ? " It only advises here and does not block." : ""}`,
    );
  }
  if (ledger?.problems.length) {
    parts.push("### The ledger", ...ledger.problems.map((p) => explainLedger(p, code)));
  } else if (ledger) parts.push(...whatIsKept(ledger, place));
  if (suggestion) {
    parts.push(
      "### A question you could ask the author",
      `**${inert(suggestion.question)}** <sub>${suggestion.id}</sub>`,
      "Optional and not checked. Ask it in your review if the answer would change your decision.",
    );
  }
  if (beforeRelease) {
    parts.push("### Before it ships", `**${inert(beforeRelease.question)}** <sub>${beforeRelease.id}</sub>`);
  }
  parts.push(footer(deck));
  return `${parts.join("\n\n")}\n`;
};

/** Shown when the diff could not be read, so nobody mistakes silence for a pass. @param {{ deck: Deck, reason: string }} input */
export const renderNotChecked = ({ deck, reason }) =>
  `${[MARKER, TITLE, `**Not checked.** ${inert(oneLine(reason, 400))}`, footer(deck)].join("\n\n")}\n`;

/** One line for each open card, for the check itself. @param {Row} row */
export const failureMessage = (row) => `${row.card.id} ${oneLine(row.card.title)}: ${explain(row, plainText)}`;
