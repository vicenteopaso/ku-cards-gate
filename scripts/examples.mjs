// Runs the real entry point on the two sample pull requests in examples/source and
// writes down exactly what it would post. The only stand-in is GitHub itself.
//
//   node scripts/examples.mjs          write examples/*.md
//   node scripts/examples.mjs --check  fail if they are out of date

import { readFileSync, writeFileSync } from "node:fs";

import { comment, fakeGitHub, pullRequest, runAction } from "../test/support/fake-github.mjs";

const at = (name) => new URL(`../examples/${name}`, import.meta.url);
const read = (name) => readFileSync(at(name), "utf8");

/** A Git diff as GitHub's API would list it. */
export const filesFrom = (diff) =>
  diff
    .split(/^diff --git /m)
    .slice(1)
    .map((part) => {
      const [, before, after] = /^a\/(\S+) b\/(\S+)/.exec(part);
      const patch = part.slice(part.indexOf("\n@@") + 1).trimEnd();
      const count = (sign) => patch.split("\n").filter((l) => l.startsWith(sign)).length;
      const status = /^new file/m.test(part) ? "added" : /^deleted file/m.test(part) ? "removed" : "modified";
      const [additions, deletions] = [count("+"), count("-")];
      return {
        filename: after,
        previous_filename: before === after ? undefined : before,
        status,
        additions,
        deletions,
        changes: additions + deletions,
        patch,
      };
    });

const run = async (name) => {
  const files = filesFrom(read(`source/${name}.diff`));
  const pull = pullRequest({ body: "", files });
  const comments = [comment(1, read(`source/${name}.answers.md`))];
  const api = await fakeGitHub({ files, comments, pull: pull.pull_request });
  try {
    const result = await runAction(api, pull);
    // what the runner shows in the list of checks: the message without the command around it
    const log = result.stdout
      .trim()
      .split("\n")
      .map((l) => l.replace(/^::(\w+) [^:]*::/, (_, level) => `${level}: `))
      .join("\n");
    return { comment: api.comments[1].body, check: `exit code ${result.code}\n${log}\n` };
  } finally {
    await api.close();
  }
};

let stale = false;
for (const name of ["passing", "blocked"]) {
  const { comment, check } = await run(name);
  for (const [file, text] of [
    [`${name}.md`, comment],
    [`${name}.check.txt`, check],
  ]) {
    if (!process.argv.includes("--check")) writeFileSync(at(file), text);
    else if (read(file) !== text) {
      console.error(`examples/${file} is out of date. Run "npm run generate".`);
      stale = true;
    }
  }
}
if (stale) process.exitCode = 1;
