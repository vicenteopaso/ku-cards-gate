// KU-02. A migration, SQL that changes a table, or a schema file.

import { fileTerms, isComment, isDoc, isTest, usable } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../../types/index.d.ts").Line} Line */

const MIGRATION = [
  /(^|\/)db\/migrate\/[^/]+\.rb$/,
  /(^|\/)migrations?\/([^/]+\/)*[^/]+\.(sql|py|[cm]?js|ts|php|rb|go|java|kt|cs|exs?)$/i,
  /(^|\/)alembic\/versions\/[^/]+\.py$/,
  /(^|\/)(V\d[\w.]*|R)__[^/]+\.(sql|java|kt)$/,
  /(^|\/)drizzle\/[^/]+\.sql$/,
];
/** In these a folder called "migration" may hold anything, so the change itself has to look like one. */
const NEEDS_PROOF = /^([cm]?js|ts|go|java|kt|cs)$/;
const NOT_A_MIGRATION =
  /(^|\/)(__init__\.py|\d+_merge_[^/]+\.py|index\.[cm]?[jt]s|env\.py|[^/]+\.Designer\.cs|[^/]+ModelSnapshot\.cs)$/;

const TABLE_SQL =
  /\b(?:create|alter|drop|truncate|rename)\s+table\s+(?:if\s+(?:not\s+)?exists\s+)?(?:only\s+)?([\w."`[\]]+)|\b(?:insert\s+into|update|delete\s+from)\s+(?:only\s+)?([\w."`[\]]+)/gi;
const COLUMN_SQL = /\b(?:add|drop|alter|rename|modify)\s+column\s+(?:if\s+(?:not\s+)?exists\s+)?([\w"`[\]]+)/gi;
const CHANGES_SQL = /\b(?:create|alter|drop|rename)\s+table\b|^\s*truncate\b|\b(?:add|drop|alter|rename)\s+column\b/i;

const CALLS = [
  // Rails, Alembic, Knex, Sequelize, TypeORM, Laravel
  /\b(?:create_table|drop_table|rename_table|change_table|add_column|remove_column|rename_column|change_column\w*|add_reference|add_index|alter_column|drop_column|create_index)\s*\(?\s*[:"'](\w+)["']?(?:\s*,\s*(?:sa\.Column\(\s*)?[:"'](\w+))?/g,
  /(?:\.|::)(?:createTable|dropTable\w*|alterTable|renameTable|table|create|addColumn|dropColumn|removeColumn|renameColumn|changeColumn)\(\s*["'`](\w+)["'`](?:\s*,\s*["'`](\w+)["'`])?/g,
  // Django and Entity Framework name the table
  /\b(?:model_name|table)\s*[=:]\s*["'](\w+)["']/g,
];
const FIELD = /\bname\s*[=:]\s*["'](\w+)["']/g; // a column, an index or a model

/** @param {string} name */
const clean = (name) => name.replace(/["`[\]]/g, "");

/** @param {Line[]} lines */
const namesIn = (lines) => {
  /** @type {string[]} */
  const tables = [];
  /** @type {string[]} */
  const others = [];
  for (const { text } of lines) {
    for (const m of text.matchAll(TABLE_SQL)) tables.push(clean(m[1] ?? m[2]));
    for (const m of text.matchAll(COLUMN_SQL)) others.push(clean(m[1]));
    for (const m of text.matchAll(FIELD)) others.push(m[1]);
    for (const call of CALLS) {
      for (const m of text.matchAll(call)) {
        tables.push(m[1]);
        if (m[2]) others.push(m[2]);
      }
    }
  }
  const bare = tables.filter((t) => t.includes(".")).map((t) => t.slice(t.lastIndexOf(".") + 1));
  return { tables: usable([...new Set(tables)]), others: usable([...new Set([...bare, ...others])]) };
};

/** @param {ChangedFile} file @param {Line[]} lines @returns {Finding} */
const finding = (file, lines) => {
  const { tables, others } = namesIn(lines);
  return {
    does: "changes",
    name: tables[0] ?? file.base,
    path: file.path,
    line: lines.find((l) => l.type === "+")?.n,
    terms: [...tables, ...others, ...fileTerms(file.path)],
  };
};

const SCHEMA = /(^|\/)(schema\.prisma|db\/schema\.rb|structure\.sql)$/;
const SCHEMA_LINE = /^\s+(\w+)\s+\w+|^\s*(?:model|enum)\s+(\w+)|\bt\.\w+\s+["':](\w+)|create_table\s+["':](\w+)/;

/** @type {Detector} */
export const data = (files) => {
  /** @type {Finding[]} */
  const found = [];
  /** @type {Finding[]} */
  const schemas = [];
  for (const file of files) {
    if (isTest(file) || isDoc(file)) continue;
    const changed = file.lines.filter((l) => /[+-]/.test(l.type) && l.text.trim() && !isComment(l.text, file.ext));
    if (!changed.length) continue;
    if (SCHEMA.test(file.path)) {
      const names = changed.map((l) => SCHEMA_LINE.exec(l.text)?.slice(1).find(Boolean)).filter(Boolean);
      if (names.length) {
        schemas.push({
          ...finding(file, changed),
          name: file.base,
          terms: [...usable(names), ...fileTerms(file.path), "schema"],
        });
      }
    } else if (MIGRATION.some((r) => r.test(file.path)) && !NOT_A_MIGRATION.test(file.path)) {
      const f = finding(file, changed);
      if (!NEEDS_PROOF.test(file.ext) || /^\d/.test(file.base) || f.name !== file.base) found.push(f);
    } else if (file.ext === "sql") {
      const lines = changed.filter((l) => CHANGES_SQL.test(l.text));
      if (lines.length) found.push(finding(file, lines));
    }
  }
  // a schema file next to its migration is the same change twice
  return found.length ? found : schemas;
};
