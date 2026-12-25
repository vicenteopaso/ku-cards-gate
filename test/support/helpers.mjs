import { makeFile, parsePatch } from "../../src/domain/diff.mjs";

/** A changed file from a short patch: lines start with "+", "-" or a space. */
export const file = (path, patch, more = {}) => {
  const text = patch.replace(/^\n/, "").replace(/\n\s*$/, "");
  return makeFile({ path, lines: parsePatch(text.startsWith("@@") ? text : `@@ -1,1 +1,1 @@\n${text}`), ...more });
};

export const names = (findings) => findings.map((f) => f.name);

/** The same file as GitHub's API returns it. */
export const listed = (filename, patch, more = {}) => {
  const lines = patch.split("\n");
  const additions = lines.filter((l) => l.startsWith("+")).length;
  const deletions = lines.filter((l) => l.startsWith("-")).length;
  return {
    filename,
    status: "modified",
    additions,
    deletions,
    changes: additions + deletions,
    patch: `@@ -1,1 +1,1 @@\n${patch}`,
    ...more,
  };
};
