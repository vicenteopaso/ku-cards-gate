// Everything the gate shows may come from a stranger: the pull request text, file
// names, package names. This module makes such text safe to print.

/** Where people say that the gate itself is wrong. A plain link: nothing is sent. */
export const REPORT_URL = "https://github.com/vicenteopaso/ku-cards-gate/issues/new/choose";

const INVISIBLE =
  // control characters, zero-width characters, text direction overrides, tag characters
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu;

const ZWSP = "\u200b";

/** Remove characters that a reader cannot see. @param {unknown} text */
export const visible = (text) =>
  String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE, "")
    .normalize("NFC");

const SECRETS = [
  /\b(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{16,}/g,
  /\bglpat-[A-Za-z0-9_-]{16,}/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{12,}\b/g,
  /\b(?:sk|pk|rk)[-_](?:[A-Za-z0-9]+[-_])*[A-Za-z0-9]{16,}/g,
  /\bxox[a-z]-[A-Za-z0-9-]{10,}/g,
  /\bAIza[A-Za-z0-9_-]{30,}/g,
  /\bnpm_[A-Za-z0-9]{30,}/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)?/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /(?<=:\/\/[^\s/:@]{0,100}:)[^\s/@]{1,200}(?=@)/g,
];

/**
 * A long unbroken run that keeps switching between letters and digits is treated
 * as a secret, whatever its format. Commit hashes and long test names are not.
 */
const looksRandom = (/** @type {string} */ run) =>
  !/^[0-9a-f]{40}$/.test(run) && (run.match(/[0-9](?=[A-Za-z])|[A-Za-z](?=[0-9])/g) ?? []).length >= 4;

/** Does the text hold a secret of a known kind? The guess about random runs stays out: it may be wrong. @param {string} text */
export const hasSecret = (text) => {
  const seen = visible(text); // a character that nobody sees must not hide one
  return SECRETS.some((pattern) => seen.search(pattern) >= 0);
};

/** @param {string} text */
export const redact = (text) => {
  let out = text;
  for (const pattern of SECRETS) out = out.replace(pattern, "[hidden]");
  return out.replace(/[A-Za-z0-9+=]{28,}/g, (run) => (looksRandom(run) ? "[hidden]" : run));
};

/** @param {string} c */
const entity = (c) => `&#${c.codePointAt(0)};`;

/**
 * Text that shows exactly as written: no formatting, links, mentions, references or HTML.
 * Characters that start a construct become character references, which can never start one.
 * The rest stays as it is, because notification mails show this source as plain text.
 *
 * @param {string} text
 */
export const inert = (text) =>
  text
    .replace(/[&<>`\\*_[\]|~$]/g, entity)
    .replace(/^[-+=]|(?<=^\d{1,9})[.)]/g, entity)
    .replace(/(?<!&)#/g, entity) // not the # of a reference made above
    .replace(/&#35;(?=\d)/g, `&#35;${ZWSP}`)
    .replace(/@(?=\S)/g, `@${ZWSP}`)
    .replace(/\b(GH-)(?=\d)/gi, `$1${ZWSP}`)
    .replace(/:(?=\/\/)/g, `:${ZWSP}`)
    .replace(/\b(www)(?=\.)/gi, `$1${ZWSP}`);

/** A code span. Inside one, Markdown, HTML, links and mentions have no meaning. @param {string} text */
const span = (text) => {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((t) => t.length));
  if (!longest) return `\`${text}\``;
  const fence = "`".repeat(longest + 1);
  return `${fence} ${text} ${fence}`;
};

/** @param {string} text @param {number} max */
const cut = (text, max) => {
  const chars = Array.from(text);
  return chars.length > max ? { text: chars.slice(0, max).join("").trimEnd(), cut: true } : { text, cut: false };
};

/** @param {unknown} text */
export const oneLine = (text, max = 80) => {
  const c = cut(redact(visible(text)).replace(/\s+/g, " ").trim(), max);
  return c.cut ? `${c.text}…` : c.text;
};

/** The text of a file. Binary files have no lines. @param {Buffer} bytes */
export const decodeText = (bytes) => (bytes.includes(0) ? "" : bytes.toString("utf8"));

/**
 * Plain text for the log of a pipeline. Azure Pipelines takes "##vso[" and "##[" for orders,
 * wherever they are in a line, and others have orders of the same form.
 *
 * @param {string} text
 */
export const logText = (text) => visible(text).replace(/##(?=\w*\[)/g, "# #");

/** Text inside an XML element or attribute. @param {string} text */
export const xml = (text) =>
  visible(text)
    .toWellFormed()
    .replace(/[\ufffe\uffff]/g, "")
    .replace(/[&<>"']/g, entity);

/** A name from the diff, shown as code. @param {string} text */
export const code = (text, max = 80) => span(oneLine(text, max) || "(no name)");

/** An answer, shown as a quote on one Markdown line. Only inline code keeps its look. @param {string} text */
export const quote = (text, { chars = 600, lines = 8, where = "in the description" } = {}) => {
  const all = redact(visible(text))
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^(```|~~~)/.test(l))
    .map((l) => l.replace(/^[-*+]\s+/, "• "));
  const short = cut(all.slice(0, lines).join("\n"), chars);
  const shown = short.text
    .split("\n")
    .map((l) =>
      l
        .split(/(`[^`]+`)/)
        .map((part) => (/^`[^`]+`$/.test(part) ? span(part.slice(1, -1)) : inert(part)))
        .join(""),
    )
    .join("<br>");
  return `> ${shown}${short.cut || all.length > lines ? ` … (the rest is ${where})` : ""}`;
};

/**
 * Escaping for workflow commands, so text can never start a command of its own.
 *
 * @param {string} name @param {{ title: string }} properties @param {string} message
 */
export const command = (name, { title }, message) => {
  const data = (/** @type {string} */ s) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  const property = (/** @type {string} */ s) => data(s).replace(/:/g, "%3A").replace(/,/g, "%2C");
  return `::${name} title=${property(title)}::${data(message)}`;
};
