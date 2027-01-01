// The optional .github/ku-cards.json of the repository that uses the gate.
// A mistake in it stops the gate with a clear message: a setting that is silently
// ignored would look like a gate that works.

import { insteadOf } from "./diff.mjs";
import { isObject } from "./event.mjs";
import { FOLDER } from "./ledger.mjs";
import { FIXED } from "./shuffle.mjs";
import { slugOf } from "./suggest.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").Filter} Filter */
/** @typedef {import("../../types/index.d.ts").Wanted} Wanted */

/** @type {Config} */
export const DEFAULTS = {
  mode: null,
  answeredBy: { all: "either", cards: {} },
  cards: {},
  custom: [],
  ignore: [],
  only: { labels: [], authors: [] },
  skip: { labels: [], authors: ["dependabot[bot]", "renovate[bot]"] },
  images: true,
  shuffle: null,
  ledger: null,
  followUps: "show",
  release: { branches: [], labels: [], cards: [] },
};

export class ConfigError extends Error {}

/** @param {string} message @returns {never} */
const fail = (message) => {
  throw new ConfigError(message);
};
/** @param {unknown} v @returns {v is string[]} */
const isTexts = (v) => Array.isArray(v) && v.every((x) => typeof x === "string" && x.trim());

/** @param {unknown} v @param {string} what @returns {string} */
const shortText = (v, what) =>
  typeof v === "string" && v.trim() && v.length <= 200 ? v : fail(`${what} must be a text of up to 200 characters`);

/** @param {unknown} value @param {string[]} allowed @param {string} where */
const onlyKeys = (value, allowed, where) => {
  if (!isObject(value)) return fail(`${where} must be an object`);
  const extra = Object.keys(value).find((k) => !allowed.includes(k));
  if (extra) fail(`${where} has an unknown setting "${extra}". Known: ${allowed.join(", ")}`);
  return value;
};

/** @param {unknown} v @param {string} what @param {string[]} otherwise @returns {string[]} */
const texts = (v, what, otherwise) => {
  if (v === undefined) return otherwise;
  return isTexts(v) ? v : fail(`${what} must be a list of texts`);
};

/** @param {unknown} v @param {string} what @param {"file" | "branch"} [names] what the patterns are for @returns {string[]} */
const patterns = (v, what, names = "file") => {
  const globs = texts(v, what, []);
  for (const glob of globs) {
    const instead = insteadOf(glob);
    if (instead) fail(`"${glob}" in ${what} matches no ${names}. Write ${instead}`);
  }
  return globs;
};

/** @param {unknown} v @param {string} what @param {boolean} otherwise @returns {boolean} */
const yesOrNo = (v, what, otherwise) => {
  if (v === undefined) return otherwise;
  return typeof v === "boolean" ? v : fail(`${what} must be true or false`);
};

/** @param {unknown} value @param {string} where @param {Filter} defaults @returns {Filter} */
const filter = (value, where, defaults) => {
  if (value === undefined) return defaults;
  const { labels, authors } = onlyKeys(value, ["labels", "authors"], where);
  return {
    labels: texts(labels, `${where}.labels`, defaults.labels),
    authors: texts(authors, `${where}.authors`, defaults.authors),
  };
};

/** @param {unknown} value @param {Deck} deck @returns {Card[]} */
const custom = (value, deck) => {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return fail("custom must be a list of cards");
  const taken = new Set(deck.cards.map((c) => c.id.toLowerCase()));
  return value.map((entry, i) => {
    const where = `custom[${i}]`;
    const { id, title, question, paths, nothing } = onlyKeys(
      entry,
      ["id", "title", "question", "paths", "nothing"],
      where,
    );
    if (typeof id !== "string" || !/^[A-Za-z][A-Za-z0-9]*-\d{1,4}$/.test(id))
      return fail(`${where}.id must look like TEAM-01`);
    if (taken.has(id.toLowerCase())) fail(`${where}.id "${id}" is already taken`);
    if (id.toUpperCase().startsWith(`${deck.prefix}-`))
      fail(`${where}.id: numbers that start with ${deck.prefix}- belong to ${deck.name}`);
    taken.add(id.toLowerCase());
    if (Array.isArray(paths) && !paths.length) fail(`${where}.paths must not be empty`);
    return {
      id,
      title: shortText(title, `${where}.title`),
      question: shortText(question, `${where}.question`),
      kind: "custom",
      ...(paths === undefined ? {} : { paths: patterns(paths, `${where}.paths`) }),
      ...(yesOrNo(nothing, `${where}.nothing`, false) ? { nothing: "accepted" } : {}),
    };
  });
};

/** @param {string} where @param {string} name */
const twice = (where, name) =>
  `${where} has "${name}" twice, and the first would be lost. Write one "${name}" with all of it`;

/**
 * Of two settings with the same name, JSON.parse keeps the last one and says nothing.
 *
 * @param {string} text valid JSON
 */
const refuseTwice = (text) => {
  /** @type {{ where: string, names: Set<string> | null, name: string, at: number }[]} the objects and lists around a place */
  const around = [];
  for (const [token, colon] of text.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}[\],]/g)) {
    const inside = around.at(-1);
    if (token === "{" || token === "[") {
      const { where = "", names, name = "", at = 0 } = inside ?? {};
      const here = names ? [where, name].filter(Boolean).join(".") : inside ? `${where}[${at}]` : "";
      around.push({ where: here, names: token === "{" ? new Set() : null, name: "", at: 0 });
    } else if (token === "}" || token === "]") around.pop();
    else if (token === "," && inside) inside.at += 1;
    else if (colon && inside?.names) {
      inside.name = JSON.parse(token.slice(0, -colon.length));
      if (inside.names.has(inside.name)) fail(twice(inside.where || "the file", inside.name));
      inside.names.add(inside.name);
    }
  }
};

/** @param {unknown} value @param {Deck} deck */
const cardSettings = (value, deck) => {
  if (!isObject(value)) return fail(`cards must be an object such as { "${deck.cards[0].id}": "off" }`);
  const ids = new Map(deck.cards.map((c) => [c.id.toUpperCase(), c.id]));
  /** @type {Record<string, string>} */
  const settings = {};
  for (const [name, setting] of Object.entries(value)) {
    const id =
      ids.get(name.toUpperCase()) ?? fail(`cards has "${name}", which is not a card in ${deck.name} ${deck.version}`);
    if (setting !== "on" && setting !== "off" && setting !== "required")
      return fail(`cards.${name} must be "on", "off" or "required"`);
    if (settings[id]) fail(twice("cards", name));
    settings[id] = setting;
  }
  return settings;
};

/** @param {unknown} value @param {Deck} deck @returns {Config["release"]} */
const releaseSettings = (value, deck) => {
  if (value === undefined) return DEFAULTS.release;
  const { branches, labels, cards } = onlyKeys(value, ["branches", "labels", "cards"], "release");
  const settings = {
    branches: patterns(branches, "release.branches", "branch"),
    labels: texts(labels, "release.labels", []),
    cards: texts(cards, "release.cards", []).map((name) => {
      const card = deck.cards.find((c) => c.id.toUpperCase() === name.toUpperCase());
      if (!card || card.kind !== "release") {
        return fail(`release.cards has "${name}", which is not a card for releases in ${deck.name} ${deck.version}`);
      }
      return card.id;
    }),
  };
  if (!settings.branches.length && !settings.labels.length)
    fail("release needs branches or labels, to know what a release is");
  return settings;
};

/** @param {unknown} value @param {Record<string, string>} cards @param {Deck} deck @returns {Config["shuffle"]} */
const shuffleSettings = (value, cards, deck) => {
  if (value === undefined || value === false) return null;
  const { fixed: name } = value === true ? { fixed: undefined } : onlyKeys(value, ["fixed"], "shuffle");
  if (name !== undefined && typeof name !== "string") return fail("shuffle.fixed must be the number of one card");
  const card = deck.cards.find((c) =>
    name === undefined ? slugOf(c) === FIXED : c.id.toUpperCase() === name.toUpperCase(),
  );
  if (!card) return fail(`shuffle.fixed is "${name}", which is not a card in ${deck.name} ${deck.version}`);
  if (cards[card.id] === "off")
    fail(`shuffle keeps ${card.id} as its fixed card, but cards turns it off. Name another in shuffle.fixed`);
  return { fixed: card.id };
};

/** @param {unknown} value @returns {Config["ledger"]} */
const ledgerSettings = (value) => {
  if (value === undefined || value === false) return null;
  if (value === true) return FOLDER;
  const folder = typeof value === "string" ? value.replace(/\/+$/, "") : "";
  const parts = folder.split("/");
  return parts.every((part) => /^[\w.-]+$/.test(part) && !/^\.+$/.test(part))
    ? folder
    : fail('ledger must be true, false or a folder in the repository, such as "docs/known-unknowns"');
};

/** @param {unknown} value @returns {Config["mode"]} */
const modeSettings = (value) => {
  if (value === undefined) return null;
  return value === "block" || value === "advise" ? value : fail('mode must be "block" or "advise"');
};

/** @param {unknown} v @param {string} what @returns {Wanted} */
const wanted = (v, what) =>
  v === "human" || v === "ai" || v === "either" ? v : fail(`${what} must be "human", "ai" or "either"`);

/** @param {unknown} value @param {Card[]} cards built in and custom @returns {Config["answeredBy"]} */
const answeredBySettings = (value, cards) => {
  if (value === undefined) return structuredClone(DEFAULTS.answeredBy);
  if (!isObject(value)) return { all: wanted(value, "answeredBy"), cards: {} };
  const ids = new Map(cards.map((c) => [c.id.toUpperCase(), c.id]));
  const { default: all = "either", ...single } = value;
  /** @type {Record<string, Wanted>} */
  const settings = {};
  for (const [name, who] of Object.entries(single)) {
    const id =
      ids.get(name.toUpperCase()) ?? fail(`answeredBy has "${name}", which is neither "default" nor one of the cards`);
    if (settings[id]) fail(twice("answeredBy", name));
    settings[id] = wanted(who, `answeredBy.${name}`);
  }
  return { all: wanted(all, "answeredBy.default"), cards: settings };
};

/** @param {unknown} value @returns {Config["followUps"]} */
const followUpSettings = (value) => {
  if (value === undefined) return DEFAULTS.followUps;
  return value === "show" || value === "block" ? value : fail('followUps must be "show" or "block"');
};

/**
 * @param {string | null} text the file, or null when there is none
 * @param {Deck} deck
 * @returns {Config}
 */
export const parseConfig = (text, deck) => {
  if (text === null) return structuredClone(DEFAULTS);
  /** @type {unknown} */
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail("it is not valid JSON");
  }
  refuseTwice(text);
  const value = onlyKeys(parsed, ["$schema", ...Object.keys(DEFAULTS)], "the file");
  const cards = cardSettings(value.cards ?? {}, deck);
  const own = custom(value.custom, deck);
  return {
    mode: modeSettings(value.mode),
    answeredBy: answeredBySettings(value.answeredBy, [...deck.cards, ...own]),
    cards,
    custom: own,
    ignore: patterns(value.ignore, "ignore"),
    only: filter(value.only, "only", DEFAULTS.only),
    skip: filter(value.skip, "skip", DEFAULTS.skip),
    images: yesOrNo(value.images, "images", DEFAULTS.images),
    shuffle: shuffleSettings(value.shuffle, cards, deck),
    ledger: ledgerSettings(value.ledger),
    followUps: followUpSettings(value.followUps),
    release: releaseSettings(value.release, deck),
  };
};

/** @param {string[]} list */
const lower = (list) => list.map((x) => x.toLowerCase());

/**
 * Why this pull request is not checked, or null when it is.
 *
 * @param {Pick<Config, "only" | "skip">} config
 * @param {{ author: string | null, labels: string[] | null }} pr null when the pipeline does not say
 */
export const reasonToSkip = ({ only, skip }, { author, labels }) => {
  const [who, has] = [(author ?? "").toLowerCase(), lower(labels ?? [])];
  if (lower(skip.authors).includes(who)) return `pull requests by ${author} are skipped`;
  const label = skip.labels.find((l) => has.includes(l.toLowerCase()));
  if (label) return `it has the label "${label}"`;
  if (!only.labels.length && !only.authors.length) return null;
  // what nobody knows is no reason to skip
  if ((only.labels.length && !labels) || (only.authors.length && author === null)) return null;
  const wanted = lower(only.authors).includes(who) || lower(only.labels).some((l) => has.includes(l));
  return wanted ? null : "it has none of the labels or authors that the gate is limited to";
};
