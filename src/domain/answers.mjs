// Finds the answers in a comment, a description or a file. People and agents write them in
// many ways, so the reader is forgiving about form: a heading, a bullet, bold text
// or "KU-14:" at the start of a line all work.

import { bylineOf, withoutByline } from "./byline.mjs";
import { visible } from "./text.mjs";

/** @typedef {import("../../types/index.d.ts").AnswerKind} AnswerKind */
/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Writer} Writer */
/** @typedef {{ isLoose?: boolean, isQuoted?: boolean }} Forms what may start an answer besides a heading: other forms, and a quoted line */

/** @param {string} s */
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** KU-01, KU-1, KU 01, KU_01 and ku01 all mean the same card, also with a longer dash. @param {{ id: string }} card */
const idPattern = ({ id }) => {
  const m = /^(.*?)-0*(\d+)$/.exec(id);
  return m ? `${escape(m[1] ?? "")}[-_ \\u2010-\\u2015]?0*${m[2]}(?!\\d)` : `${escape(id)}(?![\\w-])`;
};

/** The words alone, so that case, punctuation and spacing make no difference. @param {string} s */
export const squash = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Drop comments: GitHub does not show them, so the reviewer cannot read them either. @param {string} text */
const withoutComments = (text) => {
  /** @type {string | null} */
  let fence = null;
  let comment = false;
  const out = [];
  for (const line of text.split("\n")) {
    if (!comment) {
      const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
      if (mark && !fence) fence = mark;
      else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
    }
    if (fence) {
      out.push({ text: line, fenced: true });
      continue;
    }
    let rest = line;
    let kept = "";
    while (rest) {
      const at = rest.indexOf(comment ? "-->" : "<!--");
      if (at < 0) {
        if (!comment) kept += rest;
        break;
      }
      if (!comment) kept += rest.slice(0, at);
      rest = rest.slice(at + (comment ? 3 : 4));
      comment = !comment;
    }
    out.push({ text: kept, fenced: false });
  }
  return out;
};

const LAYOUT =
  /(`[^`\n]*`)|<\/?(?:br|p|div|span|details|summary|b|strong|i|em|u|s|sub|sup|kbd|ul|ol|li|h[1-6]|hr|center|blockquote)(?:\s[^<>]{0,200})?\/?>/gi;

/**
 * Drop tags that only arrange text, and link definitions such as "[//]: # (note)",
 * which GitHub does not show. Any other tag stays, so the reviewer sees it in the comment.
 *
 * @param {string} text
 */
const withoutLayout = (text) =>
  text.replace(LAYOUT, (_, code) => code ?? " ").replace(/^\s{0,3}\[[^\]\n]{1,200}\]:.*$/gm, "");

/** A line that tools and people add below their text: a rule, a signature, or the issue that the change closes. */
const FOOTER =
  /^(?:(?:[-*_]\s*){3,}|\u{1F916}.*|(?:co-authored-by|signed-off-by|answered-by):.*|(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+)?#\d+\.?)?$/iu;

/** Drop the footer, which would make an empty answer look like one. @param {string} text */
const withoutFooter = (text) => {
  const lines = text.split("\n");
  while (lines.length && FOOTER.test(lines.at(-1)?.trim() ?? "")) lines.pop();
  return lines.join("\n");
};

/** What may stand between the number and the answer: "**KU-14:** ", "KU-14 - ", "| KU-14 | ". @param {string} text */
const withoutSeparator = (text) => text.replace(/^[*_\]]{0,3}\s*[:.)|–—-]*[*_]{0,3}(?=\s|$)\s*/, "");

/**
 * After the number people often repeat the title or the question. That is not an answer.
 * A title counts only when it stands alone, since an answer may well start with those words.
 *
 * @param {string} text @param {Card} card
 */
const withoutQuestion = (text, card) => {
  let rest = text.trimStart();
  for (let again = true; again;) {
    again = false;
    for (const known of [card.question, card.title]) {
      const words = squash(known).split(" ").map(escape).join("[^\\p{L}\\p{N}]+");
      const end = known === card.title ? "(?=\\s*(?:[:.)*_\\]–—|-]|\\n|$))" : "(?![\\p{L}\\p{N}])";
      const m = new RegExp(`^${words}${end}[?:.)*_\\]–—| \\t-]*`, "iu").exec(rest);
      if (m) {
        rest = rest.slice(m[0].length).replace(/^\n+/, "");
        again = true;
      }
    }
  }
  return rest;
};

/** Every card, with the pattern of a line that may start an answer to it. @param {Card[]} cards */
const startsOf = (cards) =>
  cards.map((card) => ({
    card,
    // decoration, the id, more decoration; a bare id needs a separator so that
    // "KU-03 says ..." inside an answer does not start a new one
    marked: new RegExp(
      `^\\s{0,3}(?:>\\s?)*(#{1,6}\\s+|[-*+]\\s+|\\d+[.)]\\s+|\\|\\s*)?(\\[[ xX]\\]\\s+)?([*_]{1,3}|\\[)?${idPattern(card)}(.*)$`,
      "i",
    ),
  }));

/**
 * Does this line start an answer? A bare number needs a separator after it.
 *
 * @param {{ card: Card, marked: RegExp }[]} starts @param {string} line @param {Forms} [forms]
 */
const findStart = (starts, line, { isLoose = true, isQuoted = true } = {}) => {
  if (!line.trim() || (!isQuoted && /^\s{0,3}>/.test(line))) return null;
  for (const { card, marked } of starts) {
    const m = marked.exec(line);
    if (!m || !(isLoose || m[1]?.startsWith("#"))) continue;
    if (m[1] || m[3] || /^\s*([:.)–—]|-\s|$)/.test(m[4] ?? "")) return { card, m };
  }
  return null;
};

/** A line that says nothing of its own: a title above the answers, or what tools add below. @param {string} line */
const saysNothing = (line) =>
  /^\s{0,3}#{1,6}\s+(?:known unknowns|answers?)\s*$/i.test(line) || FOOTER.test(line.trim());

/**
 * @param {string} body the text, straight from outside
 * @param {Card[]} cards every card that may be answered, built in or custom
 * @param {Forms} [forms]
 * @returns {{ answers: Map<string, { text: string, by: Writer }>, isOnlyAnswers: boolean }}
 *   by card; one that is named but left empty has the text "". Whoever signs the last answer
 *   signs those that say nothing about it
 */
export const readText = (body, cards, forms) => {
  const starts = startsOf(cards);
  /** @type {Map<string, string>} */
  const found = new Map();
  /** @type {{ id: string, level: number, bullet: boolean, blank?: boolean } | null} */
  let open = null;
  let isOnlyAnswers = true;
  /** @param {string} id @param {string} line */
  const push = (id, line) => found.set(id, `${found.get(id) ?? ""}\n${line}`);

  for (const { text, fenced } of withoutComments(visible(body))) {
    if (!fenced) {
      const hit = findStart(starts, text, forms);
      if (hit) {
        const { card, m } = hit;
        const rest = m[4] ?? "";
        open = { id: card.id, level: /^#+/.exec(m[1] ?? "")?.[0].length ?? 0, bullet: /^[-*+\d]/.test(m[1] ?? "") };
        if (!found.has(card.id)) found.set(card.id, "");
        const row = m[1]?.startsWith("|"); // a table row holds the whole answer
        push(card.id, withoutQuestion(withoutSeparator(row ? rest.replace(/\|\s*$/, "") : rest), card));
        if (row) open = null;
        continue;
      }
      const heading = /^\s{0,3}(#{1,6})\s/.exec(text)?.[1];
      if (heading && open && (!open.level || heading.length <= open.level)) open = null;
      if (open?.bullet) {
        // a bullet ends at a blank line followed by text that is not indented
        if (!text.trim()) open.blank = true;
        else if (open.blank && !/^(\s{2,}|\t)/.test(text)) open = null;
        else open.blank = false;
      }
    }
    if (open) push(open.id, text);
    else if (text.trim() && !saysNothing(text)) isOnlyAnswers = false;
  }
  const last = bylineOf(visible(body));
  const answers = new Map(
    cards.flatMap((card) => {
      const raw = found.get(card.id);
      if (raw === undefined) return [];
      const text = withoutQuestion(withoutFooter(withoutByline(withoutLayout(raw))).trim(), card).trim();
      return [[card.id, { text, by: bylineOf(raw) ?? last ?? { kind: /** @type {const} */ ("unsaid") } }]];
    }),
  );
  return { answers, isOnlyAnswers };
};

/** The answers alone. @param {string} body @param {Card[]} cards @returns {Map<string, string>} card id to text */
export const parseAnswers = (body, cards) =>
  new Map([...readText(body, cards).answers].map(([id, { text }]) => [id, text]));

/**
 * An answer as it goes under a "###" heading of its own, so that it reads the same there: no
 * line starts another answer or ends this one, and a code block that was left open is closed.
 *
 * @param {string} answer @param {Card[]} cards
 */
export const underHeading = (answer, cards) => {
  const starts = startsOf(cards);
  /** @type {string | null} */
  let fence = null;
  const out = answer.split("\n").map((line) => {
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && !fence) {
      fence = mark;
      return line;
    }
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
      return line;
    }
    const safe = line.replaceAll("<!--", "&lt;!--").replace(/^\s{0,3}#{1,3}(?=\s)/, "####");
    return findStart(starts, safe) ? `• ${safe.trimStart()}` : safe;
  });
  return [...out, ...(fence ? [fence] : [])].join("\n");
};

const PLACEHOLDER = new Set([
  "todo",
  "to do",
  "tbd",
  "tba",
  "tbc",
  "to be done",
  "to be determined",
  "to be confirmed",
  "fixme",
  "xxx",
  "wip",
  "your answer",
  "your answer here",
  "answer",
  "answer here",
  "placeholder",
  "lorem ipsum",
  "fill in",
  "fill this in",
  "see above",
  "see below",
  "see diff",
  "see the diff",
  "see code",
  "see description",
  "same as above",
  "as above",
  "pending",
  "later",
]);

/** The author says that the question does not fit. */
const UNFIT = new Set(["n a", "na", "not applicable", "does not apply", "doesn t apply"]);

const NOTHING = new Set([
  "nothing",
  "none",
  "no",
  "nope",
  "nil",
  "null",
  "zero",
  "nobody",
  "no one",
  "nothing at all",
  "none at all",
  "nothing new",
  "nothing here",
  "nothing to report",
  "nothing to declare",
  "nothing to add",
  "nothing else",
  "nothing that i know of",
  "none that i know of",
  "not that i know of",
  "nothing i am aware of",
  "nothing i m aware of",
  "no assumptions",
  "no assumptions made",
  "no assumption",
  "i assumed nothing",
  "assumed nothing",
  "i added nothing",
  "added nothing",
  "nothing extra",
  "no extras",
  "no additions",
  "nothing was added",
  "nothing was assumed",
]);

const VAGUE = new Set([
  "yes",
  "ok",
  "okay",
  "done",
  "sure",
  "fine",
  "all good",
  "good",
  "lgtm",
  "handled",
  "fixed",
  "yes and yes",
  "unknown",
  "idk",
]);

/** Is this only "n/a" or the like? @param {string} text */
export const saysUnfit = (text) => UNFIT.has(squash(text));

/**
 * What kind of text is this, before anyone looks at the diff?
 *
 * @param {string} text @param {Card} card
 * @returns {AnswerKind}
 */
export const kindOfAnswer = (text, card) => {
  const plain = squash(text.replace(/<[a-z/][^<>]{0,500}>/gi, " "));
  if (!plain) return text.trim() ? "placeholder" : "empty";
  if (PLACEHOLDER.has(plain) || UNFIT.has(plain)) return "placeholder";
  if ([card.question, card.good, card.weak].some((t) => t && squash(t) === plain)) return "copied";
  if (NOTHING.has(plain)) return "nothing";
  if (VAGUE.has(plain)) return "vague";
  return "text";
};
