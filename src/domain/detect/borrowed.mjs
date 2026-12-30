// Code that somebody else wrote: a vendored folder, a minified file, a licence
// header with another name on it, or a comment that says where it was copied from.

import { CODE, fileTerms, isDoc, isTest, unique, usable } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const COPYRIGHT = /\bcopyright\b\s*(?:\(c\)|©|&copy;)?\s*(?:[\d,\s–-]+)?(?:by\s+)?([^\d\s][^\n]{2,80})/i;
/** In a file of code the word alone says nothing: it takes a sign or a year. */
const MARKED = /\bcopyright\b\s*(?:\(c\)|©|&copy;)|©|\bcopyright\b[^\n]{0,40}?\b(?:19|20)\d\d\b/i;
const COPIED =
  /(?:\/\/|#|\*|<!--|--)\s?.*?\b(?:(?:copied|adapted|borrowed|ported|lifted|taken)\s+(?:\w+\s+){0,2}from|source:|based on)\s+(https?:\/\/([\w.-]+)\/[^\s)>"']*)/i;
const SNIPPET = /https?:\/\/((?:[\w-]+\.)?(?:stackoverflow|stackexchange)\.com|gist\.github\.com)\/[^\s)>"']+/i;
const NOT_A_NAME =
  /^(copyright|rights|reserved|the|and|inc|ltd|llc|gmbh|authors?|contributors?|team|project|foundation|corporation|company|all|core|team|code|source|this|for|with|from|license|licence|licensed|under|see|file|owner|holder|holders)$/i;

/** Words of a name that say who it is, without accents. @param {string} name */
const nameWords = (name) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !NOT_A_NAME.test(w));

/** Names in a licence file of this repository. @param {string} text */
export const copyrightHolders = (text) => text.split("\n").flatMap((l) => COPYRIGHT.exec(l)?.[1].trim() ?? []);

/** vendor/github.com/x/y/z.go -> vendor/github.com, third_party/jsdiff/a.js -> third_party/jsdiff. @param {string} path */
const vendorFolder = (path) => /^(?:.*\/)?(?:vendor|third_party|node_modules)\/(?:@[^/]+\/)?[^/]+/.exec(path)?.[0];

/** @type {Detector} */
export const borrowed = (files, { owner = "", holders = [], generated = [] } = {}) => {
  /** @type {Finding[]} */
  const found = [];
  const added = generated.filter((f) => f.status === "added");
  // a package manager keeps these folders, and the lock file says what is in them
  const managed = generated.some((f) => /(^|\/)vendor\/(modules\.txt|autoload\.php|bundle\/|cache\/)/.test(f.path));
  for (const { path } of added) {
    const folder = managed ? undefined : vendorFolder(path);
    const name = folder ?? (/\.min\.(js|css)$/.test(path) ? path.slice(path.lastIndexOf("/") + 1) : undefined);
    if (name) found.push({ does: "adds", name, path, terms: [name, ...usable(name.split("/")), ...fileTerms(path)] });
  }

  const own = new Set([owner, ...holders].flatMap(nameWords));
  for (const file of files) {
    if (!CODE.test(file.ext) || isTest(file) || isDoc(file)) continue;
    const header = file.status === "added" ? file.added.slice(0, 30) : [];
    for (const l of header) {
      const holder = (MARKED.test(l.text) ? COPYRIGHT.exec(l.text) : null)?.[1]
        .replace(/\s*(\*\/|-->).*$/, "")
        .replace(/[.,]?\s*all rights reserved.*$/i, "")
        .trim();
      const words = holder ? nameWords(holder) : [];
      if (!holder || !words.length || words.some((w) => own.has(w))) continue;
      found.push({
        does: "adds code by",
        name: holder,
        path: file.path,
        line: l.n,
        terms: [holder, ...words, ...fileTerms(file.path)],
      });
      break;
    }
    const before = file.removed.map((l) => l.text).join("\n");
    for (const l of file.added) {
      const from = COPIED.exec(l.text) ?? SNIPPET.exec(l.text);
      if (!from) continue;
      const host = from[2] ?? from[1];
      const url = (from[2] ? from[1] : from[0]).replace(/^https?:\/\//, "").replace(/[.,;:]+$/, "");
      if (before.includes(url)) continue;
      found.push({
        does: "copies from",
        name: url,
        path: file.path,
        line: l.n,
        terms: [url, host, ...usable(url.split(/[/.#?=]+/)), "stack overflow", ...fileTerms(file.path)],
      });
    }
  }
  return unique(found);
};
