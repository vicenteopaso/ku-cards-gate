// A public contract that somebody else may already use: an API description, a
// schema, or the entry points of a package. Only what is removed or changed counts.
// Something that is only added has no users yet.

import { fileTerms, isComment, isDoc, isTest, usable } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../../types/index.d.ts").Line} Line */

/** Words of the format itself. Finding one of them in an answer proves nothing. */
const FORMAT_WORDS =
  /^(type|string|integer|number|boolean|object|array|items|format|required|properties|schema|schemas|components|responses|content|paths|get|put|post|patch|delete|parameters|enum|default|import|require|types|node|browser|message|optional|repeated|returns|input|true|false|null|int32|int64|uint32|uint64|bool|bytes|float|double|ref)$/i;

/** Prose and numbers in an API description that no program depends on. */
const PROSE = /^\s*-?\s*["']?(description|summary|title|examples?|version|x-[\w-]+|externalDocs|deprecated)["']?\s*:/;

/** Lines of a GraphQL schema that define something. The rest is prose between quotes. */
const GRAPHQL =
  /^\s*(?:extend\s+)?(?:type|input|interface|union|scalar|enum|directive|schema)\b|^\s*\w+\s*(?:\([^)]*\)?)?\s*:\s*\[?\w+|^\s*\w+\($|^\s*\)\s*:|^\s*[A-Z][A-Z\d]*(?:_[A-Z\d]+)*\s*$|^\s*\|/;

/** @param {ChangedFile} file @param {RegExp} pattern */
const shows = (file, pattern) => file.lines.some((l) => pattern.test(l.text));

/** @type {{ is: (file: ChangedFile) => boolean, kind: string }[]} */
const CONTRACTS = [
  {
    kind: "openapi",
    is: (f) =>
      /^(ya?ml|json)$/.test(f.ext) &&
      (/(openapi|swagger)/i.test(f.base) || shows(f, /^\s*["']?(openapi|swagger)["']?\s*:\s*["']?[23]\./)),
  },
  {
    kind: "asyncapi",
    is: (f) => /^(ya?ml|json)$/.test(f.ext) && (/asyncapi/i.test(f.base) || shows(f, /^\s*["']?asyncapi["']?\s*:/)),
  },
  { kind: "proto", is: (f) => f.ext === "proto" },
  {
    // a schema, not the queries of a client
    kind: "graphql",
    is: (f) =>
      /^(graphqls?|gql)$/.test(f.ext) &&
      (/schema/i.test(f.path) || shows(f, /^\s*(extend\s+)?(type|input|interface|union|scalar)\s+\w+/)),
  },
  {
    kind: "json schema",
    is: (f) =>
      f.ext === "json" && (/\.schema\.json$/.test(f.base) || shows(f, /"\$schema"\s*:\s*"https?:\/\/json-schema\.org/)),
  },
];

/** @param {ChangedFile} file @param {Line[]} lines @returns {Finding} */
const finding = (file, lines) => ({
  does: "changes",
  name: file.base,
  path: file.path,
  line: file.added[0]?.n,
  terms: [
    ...usable(lines.flatMap((l) => l.text.match(/[A-Za-z_][\w-]{2,}|\/[\w{}/.-]{3,}/g) ?? [])).filter(
      (t) => !FORMAT_WORDS.test(t),
    ),
    ...fileTerms(file.path),
  ],
});

/** What a line promises, without a mark that it is deprecated and other notes. @param {string} text */
const promise = (text) =>
  text
    .trim()
    .replace(/\s+@\w+(\([^)]*\))?/g, "")
    .replace(/\s*\[[^\]]*=[^\]]*\](?=;)/, "")
    .replace(/[\s,{]+$/, "");

/** @param {string} text @param {string} before */
const hasAll = (text, before) => {
  const words = new Set(text.match(/\w+/g));
  return (before.match(/\w+/g) ?? []).every((w) => words.has(w));
};

/** Lines of a contract that are gone or different now. @param {ChangedFile} file */
const broken = (file) => {
  const added = file.added.map((l) => promise(l.text));
  const kept = new Set(added);
  const isGraphql = /^(graphqls?|gql)$/.test(file.ext);
  return file.removed.filter((l) => {
    const text = promise(l.text);
    if (!/\w/.test(text) || kept.has(text) || PROSE.test(l.text)) return false;
    if (isGraphql) {
      if (!GRAPHQL.test(l.text)) return false;
      // an argument that may be left out now, a union with one more member: nobody has to change
      if (/^\s{4,}\w+\s*:/.test(l.text) && kept.has(text.replace(/!$/, ""))) return false;
      if (/^union\b/.test(text) && added.some((a) => /^union\b/.test(a) && hasAll(a, text))) return false;
    }
    return !isComment(l.text, file.ext === "json" ? "" : "yaml") && !/^("""|\/\/)/.test(text);
  });
};

const ENTRY = /^\s{0,4}"(main|module|types|typings|browser|bin|exports)"\s*:/;

/** Entry points in package.json, also those inside "exports" and "bin". @param {ChangedFile} file */
const entryPoints = (file) => {
  /** @type {Line[]} */
  const lines = [];
  let inside = false;
  for (const l of file.lines) {
    if (l.type === "@") inside = /"(exports|bin)"\s*:\s*\{/.test(l.text);
    else if (ENTRY.test(l.text)) {
      lines.push(l);
      inside = /\{\s*$/.test(l.text);
    } else if (inside && /^\s{0,2}\}/.test(l.text)) inside = false;
    else if (inside && /^\s*"[^"]+"\s*:/.test(l.text)) lines.push(l);
  }
  const kept = new Set(lines.filter((l) => l.type === "+").map((l) => l.text.trim().replace(/,$/, "")));
  return lines.filter((l) => l.type === "-" && !kept.has(l.text.trim().replace(/,$/, "")));
};

/** @type {Detector} */
export const contract = (files) => {
  /** @type {Finding[]} */
  const found = [];
  for (const file of files) {
    if (isTest(file) || isDoc(file) || file.status === "added" || /(^|\/)\.github\//.test(file.path)) continue;
    const lines =
      file.base === "package.json" ? entryPoints(file) : CONTRACTS.some(({ is }) => is(file)) ? broken(file) : [];
    if (lines.length) found.push(finding(file, lines));
  }
  return found;
};
