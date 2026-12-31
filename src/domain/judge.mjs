// Puts the diff and the answers side by side. No network, no clock, no randomness:
// the same pull request always gets the same result.

import { kindOfAnswer, parseAnswers, saysUnfit, squash } from "./answers.mjs";
import { assumed, unasked } from "./detect/contradiction.mjs";
import { detect } from "./detect/index.mjs";
import { mentions } from "./detect/shared.mjs";
import { matchesAny, matchesBranch } from "./diff.mjs";
import { callsForAction, splitFollowUp } from "./followup.mjs";
import { canBeDrawn, DRAWN, pileFor } from "./shuffle.mjs";
import { slugOf, suggest } from "./suggest.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").Dealt} Dealt */
/** @typedef {import("../../types/index.d.ts").DetectContext} DetectContext */
/** @typedef {import("../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../types/index.d.ts").Judgement} Judgement */
/** @typedef {import("../../types/index.d.ts").Row} Row */

/** With many findings an answer has to name this many. More would be a list nobody reads. */
export const MUST_NAME = 5;

/** What can contradict a bare "nothing", by the name of the card's file, which never changes. @type {Record<string, Detector>} */
export const CONTRADICTS = { "unchecked-assumption": assumed, "unrequested-addition": unasked };

/** An answer of up to this many words may be honest twice: "I did not check", "No test covers it". */
export const SHORT_ANSWER = 8;

/** Cards of these kinds need a sentence, unless the card itself accepts "nothing". */
const NEEDS_A_SENTENCE = ["always", "custom"];

/**
 * @param {Card} card @param {string | undefined} answer @param {Finding[]} findings @param {ChangedFile[]} files
 * @param {Map<string, string>} kept the answers in the ledger, by their words
 * @returns {Pick<Row, "status" | "nothing" | "unnamed" | "keptIn">}
 */
const judgeOne = (card, answer, findings, files, kept) => {
  if (answer === undefined) return { status: "missing" };
  const kind = kindOfAnswer(answer, card);
  if (kind === "empty") return { status: "missing" };
  if (kind === "placeholder" || kind === "copied" || kind === "vague") return { status: kind };
  if (kind === "nothing") {
    if (findings.length) return { status: "contradicted", unnamed: findings };
    if (card.nothing !== "accepted" && NEEDS_A_SENTENCE.includes(card.kind)) return { status: "vague" };
    const against = CONTRADICTS[slugOf(card)]?.(files) ?? [];
    return against.length ? { status: "contradicted", unnamed: against } : { status: "answered", nothing: true };
  }
  const words = squash(answer);
  const keptIn = words.split(" ").length > SHORT_ANSWER ? kept.get(words) : undefined;
  if (keptIn) return { status: "repeated", keptIn };
  const unnamed = findings.filter((f) => !mentions(answer, f));
  const named = findings.length - unnamed.length;
  if (named < Math.min(MUST_NAME, findings.length)) return { status: "unnamed", unnamed };
  return { status: "answered" };
};

/** Does the author say that the question does not fit, and does the diff not say otherwise? @param {string} answer @param {Finding[]} findings */
const isUnfit = (answer, findings) => !findings.length && saysUnfit(answer);

/**
 * The questions that a shuffle asks: the fixed card and the first of the pile. When the
 * answer to one of them is that there is nothing to say, the next card of the pile is
 * dealt as well, once for each.
 *
 * @param {{ deck: Deck, config: Config, answers: Map<string, string>, files: ChangedFile[], number: number,
 *   kept: Map<string, string>, findingsOf: (card: Card) => Finding[] }} input
 * @returns {Map<Card, Dealt>}
 */
const shuffled = ({ deck, config, answers, files, number, kept, findingsOf }) => {
  /** @type {Map<Card, Dealt>} */
  const dealt = new Map();
  const { shuffle } = config;
  if (!shuffle) return dealt;
  // a card that is off or required has left the pile
  const free = deck.cards.filter(
    (c) => canBeDrawn(c) && c.id !== shuffle.fixed && (config.cards[c.id] ?? "on") === "on",
  );
  const pile = pileFor(free, number);
  for (const card of deck.cards) if (card.id === shuffle.fixed) dealt.set(card, { how: "fixed" });
  for (const card of pile.splice(0, DRAWN)) dealt.set(card, { how: "drawn" });
  for (const card of [...dealt.keys()]) {
    const answer = answers.get(card.id);
    if (answer === undefined) continue;
    const wasted = isUnfit(answer, findingsOf(card)) || judgeOne(card, answer, findingsOf(card), files, kept).nothing;
    const next = wasted ? pile.shift() : undefined;
    if (next) dealt.set(next, { how: "instead", of: card.id });
  }
  return dealt;
};

/**
 * The answers of a pull request. Its description counts first, and a file that it adds to the
 * ledger only for what the description leaves empty.
 *
 * @param {string} body @param {string} filed @param {Card[]} cards
 */
const readAnswers = (body, filed, cards) => {
  const answers = parseAnswers(filed, cards);
  for (const [id, answer] of parseAnswers(body, cards)) if (answer || !answers.has(id)) answers.set(id, answer);
  return answers;
};

/** Is this pull request meant for a release, by its base branch or by a label? @param {Config} config @param {string} branch @param {string[]} labels */
const isRelease = ({ release }, branch, labels) =>
  matchesBranch(branch, release.branches) ||
  release.labels.some((l) => labels.some((has) => has.toLowerCase() === l.toLowerCase()));

/**
 * @param {{ deck: Deck, config: Config, files: ChangedFile[], body: string, filed?: string, number: number, baseBranch?: string, labels?: string[], context?: DetectContext, kept?: Map<string, string> }} input
 *   body is the description; filed is what the pull request adds to the ledger; context is
 *   what the detectors know besides the diff; kept are the answers in the ledger
 * @returns {Judgement}
 */
export const judge = ({
  deck,
  config,
  files,
  body,
  filed = "",
  number,
  baseBranch = "",
  labels = [],
  context = {},
  kept = new Map(),
}) => {
  const cards = [...deck.cards, ...config.custom];
  const written = readAnswers(body, filed, cards);
  // what is judged is the answer alone, and what is shown is all of it
  const answers = new Map([...written].map(([id, answer]) => [id, splitFollowUp(answer).text]));
  /** @param {Card} card */
  const callsOf = (card) => {
    const calls = callsForAction(written.get(card.id) ?? "", number);
    return calls.length ? { calls } : {};
  };
  const found = detect(files, context);
  const release = isRelease(config, baseBranch, labels);
  /** @param {Card} card */
  const findingsOf = (card) => (card.trigger ? (found[card.trigger] ?? []) : []);
  const asked = shuffled({ deck, config, answers, files, number, kept, findingsOf });
  /** @type {Row[]} */
  const rows = [];
  for (const card of cards) {
    const setting = config.cards[card.id] ?? "on";
    if (setting === "off") continue;
    const findings = findingsOf(card);
    const { paths } = card;
    const touched = paths && files.some((f) => matchesAny(f.path, paths));
    const required =
      setting === "required" ||
      (card.kind === "always" && !config.shuffle) ||
      asked.has(card) ||
      findings.length > 0 ||
      (release && config.release.cards.includes(card.id)) ||
      (card.kind === "custom" && (!paths || touched));
    const answer = answers.get(card.id);
    if (!required) {
      // an answer nobody asked for is still worth showing, unless it is an old one. It never fails the check
      if (
        answer &&
        kindOfAnswer(answer, card) === "text" &&
        judgeOne(card, answer, [], files, kept).status === "answered"
      )
        rows.push({ card, answer: written.get(card.id), findings, status: "answered", extra: true, ...callsOf(card) });
      continue;
    }
    const dealt = asked.get(card);
    // a card dealt instead of another cannot be put aside as well
    const unfit = dealt && dealt.how !== "instead" && isUnfit(answer ?? "", findings);
    const judged = unfit
      ? { status: /** @type {const} */ ("answered"), nothing: true, unfit }
      : judgeOne(card, answer, findings, files, kept);
    // an answer that has to be written again is not looked at
    const counts = judged.status === "answered" || judged.status === "unnamed";
    rows.push({
      card,
      answer: written.get(card.id),
      findings,
      ...(dealt && { dealt }),
      ...judged,
      ...(counts && callsOf(card)),
    });
  }
  const answered = rows.filter((r) => r.status === "answered");
  /** Cards of a kind that are neither turned off nor already in use. @param {string} kind */
  const free = (kind) =>
    deck.cards.filter((c) => c.kind === kind && config.cards[c.id] !== "off" && !rows.some((r) => r.card === c));
  return {
    answered,
    open: rows.filter((r) => r.status !== "answered"),
    followUps: rows.filter((r) => r.calls),
    suggestion: suggest(free("reviewer"), files, number),
    // with a list of its own a team has said what it wants to be asked
    beforeRelease: release && !config.release.cards.length ? suggest(free("release"), [], number) : undefined,
  };
};
