// An error that is caught and dropped, or only logged, so that the program goes on
// as if nothing had happened.

import { CODE, fileTerms, isComment, isDoc, isTest, usable, withoutComment } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../../types/index.d.ts").Line} Line */

const BRACES = /^([cm]?[jt]sx?|vue|svelte|java|kts?|scala|groovy|cs|php|swift|dart)$/;
const LOG =
  /^\s*(?:await\s+)?(?:this\.|self\.|_)?(?:console|log|logger|logging|_?logger|Log|Logger|Rails\.logger|Sentry)\w*(?:\??\.\w+)*\s*\(|^\s*(?:print|println|puts|warn|error_log|System\.(?:out|err)\.print\w*)\s*[( ]|^\s*\w+\.printStackTrace\(\)/;

const EMPTY_CATCH = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*(?:\/\*.*?\*\/\s*)?\}/; // catch (e) {}
const CATCH_CALL =
  /\.catch\(\s*(?:noop|_\.noop|\(\s*\w*\s*\)\s*=>\s*(?:\{\s*\}|(null|undefined|void 0|\[\]|false)))\s*\)/; // .catch(() => {})
const CLEANUP_CALL =
  /\.(?:cancel|abort|close|dispose|destroy|release|disconnect|unsubscribe|cleanup)\([^)]*\)\.catch\(/i;
/** In Python it is common to try something and go on when it is not there. */
const EXPECTED =
  /^\s*except\s*\(?\s*(?:\w+\.)*(?:ImportError|ModuleNotFoundError|FileNotFoundError|FileExistsError|ProcessLookupError|KeyError|IndexError|ValueError|AttributeError|StopIteration|StopAsyncIteration|CancelledError|DoesNotExist)\b/;

/** Cleaning up may fail without harm. */
const HARMLESS =
  /\b(?:rm|rmdir|mkdir|kill|pkill|killall|umount|grep|which|command\s+-v|docker\s+(?:rm|stop|kill|network|volume)|git\s+(?:diff|branch\s+-D)|unlink|systemctl\s+stop)\b/;

/** What stands in a block that starts at `from`: its lines, or null when the diff does not show its end. @param {Line[]} lines @param {number} from */
const block = (lines, from) => {
  const body = [];
  for (const l of lines.slice(from + 1, from + 14)) {
    if (l.type === "@") return null;
    if (/^\s*\}/.test(l.text)) return body;
    if (l.text.trim()) body.push(l);
  }
  return null;
};

/** The same for Python: the lines that are indented deeper. @param {Line[]} lines @param {number} from */
const suite = (lines, from) => {
  const depth = /^\s*/.exec(lines[from].text)?.[0].length ?? 0;
  const body = [];
  for (const l of lines.slice(from + 1, from + 14)) {
    if (l.type === "@") return body.length ? body : null;
    if (!l.text.trim()) continue;
    if ((/^\s*/.exec(l.text)?.[0].length ?? 0) <= depth) return body;
    body.push(l);
  }
  return body.length ? body : null;
};

/** @param {Line[] | null} body */
const isPass = (body) =>
  body?.filter((l) => !isComment(l.text, "py")).every((l) => /^\s*(pass|\.\.\.|continue)\s*(#.*)?$/.test(l.text));

/** Does nothing but log, or nothing at all? A log call may go over several lines. @param {Line[] | null} body @param {string} ext */
const dropsIt = (body, ext) => {
  if (!body) return false;
  let depth = 0;
  return body.every(({ text }) => {
    const inside = depth > 0;
    if (isComment(text, ext)) return true;
    const quiet = inside || LOG.test(text) || /^\s*(pass|\.\.\.|continue|nil|null)\s*;?\s*$/.test(text);
    if (quiet) depth += (text.match(/[([{]/g) ?? []).length - (text.match(/[)\]}]/g) ?? []).length;
    return quiet;
  });
};

/**
 * `const x = await load().catch(() => null)` hands a value on, and the code after it can look at it.
 * The statement may have started some lines above.
 *
 * @param {Line[]} lines @param {number} i
 */
const isUsed = (lines, i) => {
  const depth = lines[i].text.search(/\S/);
  let start = i;
  while (start > 0 && i - start < 30 && /^\s*[}).\]]/.test(lines[start].text)) {
    do start--;
    while (start > 0 && (!lines[start].text.trim() || lines[start].text.search(/\S/) > depth));
  }
  const before = lines[start].text.replace(/\.catch\(.*$/, "");
  return /\breturn\b|[^=!<>]=(?![=>])|\w\(\s*await\b/.test(before);
};

/** @param {ChangedFile} file @param {Line[]} lines without the removed ones @param {number} i */
const dropped = (file, lines, i) => {
  const { text } = lines[i];
  if (BRACES.test(file.ext)) {
    const call = CATCH_CALL.exec(text);
    if (call) return !CLEANUP_CALL.test(text) && !(call[1] && isUsed(lines, i));
    if (EMPTY_CATCH.test(text)) return true;
    return /\bcatch\s*(?:\([^)]*\)|[\w\s:]*)?\s*\{\s*$/.test(text) && dropsIt(block(lines, i), file.ext);
  }
  switch (file.ext) {
    case "py":
      if (EXPECTED.test(text) && (/:\s*(pass|\.\.\.)\s*$/.test(text) || isPass(suite(lines, i)))) return false;
      return (
        /^\s*except\b.*:\s*(pass|\.\.\.)\s*$/.test(text) ||
        /\bsuppress\(\s*(Base)?Exception\s*\)/.test(text) ||
        (/^\s*except\b[^#]*:\s*(#.*)?$/.test(text) && dropsIt(suite(lines, i), "py"))
      );
    case "rb":
      return (
        /\brescue\s+nil\b/.test(text) ||
        (/^\s*rescue\b/.test(text) && /^\s*(nil\s*)?end\s*$/.test(lines[i + 1]?.text ?? ""))
      );
    case "go":
      return (
        (/^\s*_\s*=\s*[\w.]+\(/.test(text) &&
          !/\.(Close|Flush|Unlock|Rollback|Fprint\w*|Write\w*|Sync)\(|fmt\./.test(text)) ||
        (/^\s*if\s+err\s*!=\s*nil\s*\{\s*$/.test(text) && dropsIt(block(lines, i), "go"))
      );
    case "rs":
      return /^\s*let\s+_\s*=\s*[^;]*\(/.test(text) && !/\b(write|writeln)!|\.send\(|drop\(/.test(text);
    default:
      return false;
  }
};

const IGNORES_ALL = /\|\|\s*(true|:)(\s|$|["'])|^\s*set \+e\b/;

/** The first word of a command, or the name of a script, to know a line again after a change. @param {string} text */
const startOf = (text) => /^\s*(?:-\s*)?(?:run:\s*)?(\S+)/.exec(text)?.[1];

const SCRIPT = /(^|\/)(Dockerfile[^/]*|Makefile|\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.ya?ml|package\.json)$/;

/** @type {Detector} */
export const swallowed = (files, { found = {} } = {}) => {
  const asked = new Set((found.test ?? []).map((f) => `${f.path}:${f.line}`));
  /** @type {Finding[]} */
  const list = [];
  for (const file of files) {
    if (isTest(file) || isDoc(file)) continue;
    const isScript = SCRIPT.test(file.path) || /^(sh|bash)$/.test(file.ext);
    if (!isScript && !CODE.test(file.ext)) continue;
    const lines = file.lines.filter((l) => l.type !== "-");
    const bare = (/** @type {string} */ text) => withoutComment(text, file.ext).trim();
    const before = new Set(file.removed.map((l) => bare(l.text)));
    /** Was this only moved or indented? @param {number} i */
    const isOld = (i) =>
      // Go: "f()" that becomes "_ = f()" ignored the error before as well
      before.has(bare(lines[i].text).replace(file.ext === "go" ? /^_\s*=\s*/ : "", "")) &&
      (!/\{\s*$|:\s*$/.test(lines[i].text) || before.has(bare(lines[i + 1]?.text ?? "")));
    // a command that was already forgiven, and got another argument
    const forgivenBefore = new Set(file.removed.filter((l) => IGNORES_ALL.test(l.text)).map((l) => startOf(l.text)));
    const hits = lines.flatMap((l, i) => {
      if (l.type !== "+" || isComment(l.text, file.ext) || isOld(i) || asked.has(`${file.path}:${l.n}`)) return [];
      if (isScript)
        return IGNORES_ALL.test(l.text) && !HARMLESS.test(l.text) && !forgivenBefore.has(startOf(l.text)) ? [i] : [];
      return dropped(file, lines, i) ? [i] : [];
    });
    if (!hits.length) continue;
    // what was tried: the calls just above, for people who name the function in place of the file
    const tried = hits.flatMap((i) =>
      lines
        .slice(Math.max(0, i - 8), i + 3)
        .flatMap((l) => [...l.text.matchAll(/\b([A-Za-z_]\w{3,})\s*\(/g)].map((m) => m[1])),
    );
    list.push({
      does: isScript ? "ignores a failure in" : "drops an error in",
      name: file.base,
      path: file.path,
      line: lines[hits[0]].n,
      terms: [
        ...usable(tried).filter(
          (t) => !/^(catch|function|return|while|switch|await|error|print|console|except)$/i.test(t),
        ),
        ...fileTerms(file.path),
      ],
    });
  }
  return list;
};
