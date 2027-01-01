// The one comment of the gate: every card that is asked, with its answer. Also the same text for
// the job summary, and the message of a failing check.

import { splitFollowUp } from "../domain/followup.mjs";
import { MUST_NAME } from "../domain/judge.mjs";
import { code, inert, oneLine, quote, REPORT_URL } from "../domain/text.mjs";
import { layOut } from "./cards.mjs";

/** @typedef {import("../../types/index.d.ts").Comment} Comment */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../types/index.d.ts").Judgement} Judgement */
/** @typedef {import("../../types/index.d.ts").LedgerPart} LedgerPart */
/** @typedef {import("../../types/index.d.ts").Mode} Mode */
/** @typedef {import("../../types/index.d.ts").Place} Place */
/** @typedef {import("../../types/index.d.ts").Row} Row */
/** @typedef {import("../../types/index.d.ts").Said} Said */
/** @typedef {{ deck: Deck, config: Config, result: Judgement, mode: Mode, notes?: string[], ledger?: LedgerPart, place?: Place, waits?: Row[], pictures?: string }} CommentInput */
/** @typedef {(text: string, max?: number) => string} Show prints one name, as code or as plain text */

export const MARKER = "<!-- ku-cards-gate -->";
const TITLE = "## Known unknowns for this PR";
const MAX_NAMES = MUST_NAME;
/** Where the answered cards are when nobody says which version runs. */
const PICTURES = "https://raw.githubusercontent.com/vicenteopaso/ku-cards-gate/main/vendor/ku-cards/answered";

/** Is this the comment of the gate? A person can copy the marker, but not be a bot. @param {Comment} comment */
export const isOwn = ({ isBot, body }) => isBot && body.startsWith(MARKER);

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

/** The line with which a writer signs. */
const SIGNED = { human: "Answered-by: human", ai: "Answered-by: Claude" };

/** Why an answer does not count although there is one. @param {Row} row @param {Show} show */
const wrongWriter = ({ wanted, said }, show) => {
  const [who, other] = wanted === "human" ? ["A person", "a person"] : ["An agent", "an agent"];
  if (said?.by.kind === "unsaid") {
    const line = wanted === "human" ? SIGNED.human : `a line such as ${show(SIGNED.ai)}`;
    return `${who} has to answer this card, and this answer does not say who wrote it. If ${other} did, add ${wanted === "human" ? `the line ${show(line)}` : line}.`;
  }
  const by = said?.by.kind === "agent" ? show(said.by.name ?? "an agent") : "a person";
  return `${who} has to answer this card, and ${by} wrote this. It is a draft until ${other} has answered.`;
};

/** What is wrong with an open card, and what to do. @param {Row} row @param {Show} show @param {{ places?: boolean }} [options] */
export const explain = (row, show, options) => {
  const { status, findings, dealt, wanted, keptIn = "", unnamed = [] } = row;
  const diff = (/** @type {Finding[]} */ f) => `the diff ${describe(f, show, options)}`;
  const upper = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);
  const why = findings.length ? `${upper(diff(findings))}. ` : howDealt(dealt);
  switch (status) {
    case "missing":
      return `${why}There is no answer yet.${wanted ? ` ${wanted === "human" ? "A person" : "An agent"} has to give it.` : ""}`;
    case "writer":
      return `${why}${wrongWriter(row, show)}`;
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

/** The account behind an answer, with a link to what it wrote. @param {Said} said */
const accountOf = ({ login = "", url = "" }) => {
  const name = inert(oneLine(login.replace(/\[bot\]$/, ""), 60));
  return name && /^https:\/\/[\w.:/#?=&%-]+$/.test(url) ? `[${name}](${url})` : name;
};

/** Who wrote an answer, as far as anyone can tell. @param {Said | undefined} said */
const signature = (said) => {
  if (!said) return "";
  const account = accountOf(said);
  const agent = said.by.kind === "agent" ? inert(oneLine(said.by.name ?? "an agent", 60)) : "";
  if (agent)
    return ` · ${agent}${account && !account.startsWith(`[${agent}]`) ? `, posted by ${account}` : account && ` (${account.replace(/^\[[^\]]*\]/, "[comment]")})`}`;
  if (said.by.kind === "person") return ` · a person${account && `, ${account}`}`;
  return account && ` · ${account}`;
};

/** @param {Row} row @param {{ chars: number, where?: string }} options */
const answeredText = ({ card, answer, said, findings, nothing, unfit }, { chars, where }) => {
  const seen = findings.length
    ? ` · in the diff: ${findings
        .slice(0, MAX_NAMES)
        .map((f) => code(f.name))
        .join(", ")}${findings.length > MAX_NAMES ? ` and ${findings.length - MAX_NAMES} more` : ""}`
    : "";
  // "Nothing" with a follow-up is more than nothing
  const plain = nothing && splitFollowUp(answer ?? "").followUp === null;
  return `**${inert(card.question)}**<br><sub>${card.id}${signature(said)}${seen}</sub>\n\n${plain ? `> ${unfit ? "Does not apply" : "Nothing"}.` : quote(answer ?? "", { chars, where })}`;
};

/** @param {Row} row @param {{ chars: number, where?: string }} options */
const openText = (row, options) => {
  const { card, answer, said, status } = row;
  // an answer from the wrong one is worth reading, so it stays in sight
  const draft = status === "writer" ? `\n\n${quote(answer ?? "", options)}` : "";
  return `**${inert(card.question)}**<br><sub>${card.id}${draft && signature(said)}</sub>\n\n${explain(row, code, { places: true })}${draft}`;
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
    const [where, shown] = path ? [show(path, 120), "the branch"] : ["One of the answers", "this page"];
    return `${where} holds what looks like a key or a password, and the answers are kept for good. Take it out before the merge, and replace that key: ${shown} has already shown it.`;
  }
  // a revert removes the entry that came with the change, and this is how to get it back
  const back = restore ? ` To bring it back, run ${show(restore, 300)} and commit.` : "";
  return `${show(path, 120)} is already in the ledger and must stay as it is, also when the change is reverted.${back} To correct it, say so in a new entry.`;
};

/** One line for the check itself. @param {LedgerPart["problems"][number]} p */
export const ledgerMessage = (p) => `Ledger: ${explainLedger(p, plainText)}`;

/** What somebody can copy, with room for the answers. @param {Row[]} rows @param {string} [signed] */
const toFillIn = (rows, signed) =>
  [
    "```markdown",
    ...rows.map(({ card }) => `### ${card.id} ${oneLine(card.question, 200).replaceAll("`", "'")}\n\n`),
    ...(signed ? [signed] : []),
    "```",
  ].join("\n");

/** How to answer in a comment. Each writer gets a text to copy. @param {Row[]} open */
const howToReply = (open) => {
  const groups = [
    { rows: open.filter((r) => !r.wanted), signed: undefined, who: "An agent or a person can answer" },
    { rows: open.filter((r) => r.wanted === "human"), signed: SIGNED.human, who: "A person has to answer" },
    {
      rows: open.filter((r) => r.wanted === "ai"),
      signed: SIGNED.ai,
      who: "An agent has to answer, and signs with its name",
    },
  ].filter(({ rows }) => rows.length);
  const [first] = groups;
  return [
    "Reply to this pull request with a comment. Copy the text, and write below each heading.",
    ...groups.flatMap(({ rows, signed, who }) => [
      ...(groups.length > 1 || first?.signed ? [`**${who}:**`] : []),
      toFillIn(rows, signed),
    ]),
    `The answers then move onto the cards here, your comment is folded, and the check runs again. Nothing else in CI runs for it. To correct an answer, edit your comment or write a new one: the newest counts.${first?.signed ? "" : ` An agent adds a last line with its name, such as ${code(SIGNED.ai)}.`}`,
  ].join("\n\n");
};

/** Where to write an answer, and what starts the check again. @param {Row[]} open @param {Place} place @param {LedgerPart | undefined} ledger */
export const howToAnswer = (open, place, ledger) => {
  if (place === "comment") return howToReply(open);
  const under = `under a heading such as \`### ${open[0]?.card.id ?? ""}\``;
  if (place === "description")
    return `To answer, edit the description and write ${under}. Then run this job again: the edit alone starts nothing.`;
  const [entry] = ledger?.entries ?? [];
  const add = `add a file such as ${code(`${ledger?.folder}/${ledger?.number}-short-name.md`, 120)} to`;
  const file = entry ? `edit ${code(entry, 120)} on` : add;
  return `To answer, ${file} this branch and write ${under}. Then push, and the check runs again. The answers are merged with the change and stay in the repository.`;
};

const KEEP = "https://github.com/vicenteopaso/ku-cards-gate#keep-the-answers";

/** What becomes of the answers after the merge. @param {LedgerPart} ledger @param {Place} place */
export const whatIsKept = ({ folder, entries, saved, page }, place) => {
  const said = [];
  if (entries.length) said.push(`Kept in the ledger: ${list(entries.map((path) => code(path, 120)))}.`);
  if (saved) {
    const earlier = page ? ` [The ledger](${page}) has those of earlier changes.` : "";
    said.push(
      `After the merge, these answers stay with the commit, as a Git note.${earlier} Leave out keys, passwords and personal data.`,
    );
  } else if (saved === false && place === "comment" && !entries.length) {
    said.push(
      `**These answers will not be kept.** The ledger is on, but no workflow on the base branch keeps them after the merge. [Add that workflow](${KEEP}).`,
    );
  } else if (saved === false && place === "description" && !entries.length) {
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
const render = (input, chars) => {
  const { deck, config, result, mode, notes = [], ledger, place = "comment", waits = [], pictures = PICTURES } = input;
  const { answered, open, followUps, suggestion, beforeRelease } = result;
  const { images } = config;
  const album = { deck, images, pictures };
  const options = { chars, where: { comment: "in the comment", description: undefined, file: "in the ledger" }[place] };
  const parts = [MARKER, TITLE, headline(result)];
  if (open.length && images)
    parts.push("<sub>White on a card is what nobody has said yet. An answer fills it in.</sub>");
  if (followUps.length) {
    const isAwaited = waits.length > 0 && mode === "block";
    parts.push(`### ${FOLLOW_UPS}`, followUps.map((row) => `- ${whatCalls(row, code, isAwaited)}`).join("\n"));
    parts.push(...waysToFollowUp(isAwaited));
  }
  for (const n of notes) parts.push(`**Note:** ${n}`);
  if (open.length) {
    parts.push(
      "### Still open",
      ...layOut(
        open.map((row) => ({ card: row.card, text: openText(row, options) })),
        album,
      ),
    );
    parts.push(
      "### How to answer",
      `${howToAnswer(open, place, ledger)}${mode === "advise" ? " It only advises here and does not block." : ""}`,
    );
  }
  if (answered.length) {
    // answers with something in them first: that is what a reviewer came for
    // and those nobody asked for last
    const rank = (/** @type {Row} */ r) => (r.extra ? 2 : Number(Boolean(r.nothing)));
    const order = [...answered].sort((a, b) => rank(a) - rank(b));
    if (open.length || followUps.length) parts.push("### The answers");
    const shown = order.map((row) => ({ card: row.card, isAnswered: true, text: answeredText(row, options) }));
    parts.push(...layOut(shown, album));
  }
  if (ledger?.problems.length) {
    parts.push("### The ledger", ...ledger.problems.map((p) => explainLedger(p, code)));
  } else if (ledger) parts.push(...whatIsKept(ledger, place));
  if (suggestion) {
    const text = `**${inert(suggestion.question)}**<br><sub>${suggestion.id}</sub>\n\nOptional and not checked. Ask it in your review if the answer would change your decision.`;
    parts.push("### A question you could ask the author", ...layOut([{ card: suggestion, text }], album));
  }
  if (beforeRelease) {
    const text = `**${inert(beforeRelease.question)}**<br><sub>${beforeRelease.id}</sub>`;
    parts.push("### Before it ships", ...layOut([{ card: beforeRelease, text }], album));
  }
  parts.push(footer(deck));
  return `${parts.join("\n\n")}\n`;
};

/** Shown when the diff could not be read, so nobody mistakes silence for a pass. @param {{ deck: Deck, reason: string }} input */
export const renderNotChecked = ({ deck, reason }) =>
  `${[MARKER, TITLE, `**Not checked.** ${inert(oneLine(reason, 400))}`, footer(deck)].join("\n\n")}\n`;

/** One line for each open card, for the check itself. @param {Row} row */
export const failureMessage = (row) => `${row.card.id} ${oneLine(row.card.title)}: ${explain(row, plainText)}`;
