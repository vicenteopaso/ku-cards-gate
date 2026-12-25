// KU-05. Someone or something gets access: workflow tokens, cloud roles, cluster
// roles, database grants, storage rules and code owners.

import { fileTerms, isComment, isDoc, isTest, unique, usable } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../../types/index.d.ts").Line} Line */

const WORKFLOW = /(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/;
const SCOPE =
  /^\s*["']?(actions|artifact-metadata|attestations|checks|contents|deployments|discussions|id-token|issues|models|packages|pages|pull-requests|repository-projects|security-events|statuses)["']?\s*:\s*["']?write\b/;

const SCOPE_INLINE = /\b([a-z-]+)["']?\s*:\s*["']?write\b/g; // permissions: { contents: write }
const POLICY =
  /["']?\beffect["']?\s*[:=]\s*["']?(\w+\.)?allow(?=["',}\]]|\s*$)|\bactions\s*[:=]\s*\[|PolicyStatement|aws_iam_policy_document/i;
const ACTION = /(?:^|[\s"'[,])([a-z][a-z0-9-]+:(?:\*|[A-Z][A-Za-z0-9]*\*?))(?=["'\],\s]|$)/g;
const ANY_ACTION = /["']?\bActions?["']?\s*[:=]\s*\[?\s*["']\*["']/i;
const CDK_GRANT =
  /\.(grant(?:Read|Write|ReadWrite|Put|Delete|Invoke|Publish|SendMessages|ConsumeMessages|PullPush|Encrypt|Decrypt|AssumeRole)\w*)\(/;
const TERRAFORM =
  /^\s*resource\s+"(aws_iam_\w+|aws_s3_bucket_(?:policy|acl|public_access_block)|aws_lambda_permission|google_\w*iam_\w+|azurerm_role_\w+|kubernetes_(?:cluster_)?role\w*)"\s+"([\w-]+)"/;
const RBAC = /^\s*kind:\s*["']?((?:Cluster)?Role(?:Binding)?)\b/;

/** @param {string | undefined} s */
const lastWord = (s) => s?.replace(/["`;]/g, "").split(".").at(-1);

/** @param {string} text */
const inSql = (text) => {
  const grant = /^\s*grant\s+(.{1,120}?)\s+(?:on\s+(?:table\s+|schema\s+)?([\w."]+)\s+)?to\s+([\w"]+)/i.exec(text);
  if (grant)
    return {
      name: `GRANT ${grant[1]}`,
      terms: ["grant", ...usable([lastWord(grant[2]), lastWord(grant[3]), grant[1]])],
    };
  const policy = /^\s*create\s+policy\s+("[^"]+"|\w+)\s+on\s+([\w."]+)/i.exec(text);
  if (policy)
    return {
      name: `CREATE POLICY ${policy[1]}`,
      terms: ["policy", ...usable([policy[1].replaceAll('"', ""), lastWord(policy[2])])],
    };
  if (/\bdisable\s+row\s+level\s+security\b/i.test(text))
    return { name: "DISABLE ROW LEVEL SECURITY", terms: ["row level security", "rls"] };
  return null;
};

/** @type {Detector} */
export const permission = (files) => {
  /** @type {Finding[]} */
  const found = [];
  // a job that moves to another workflow takes its permissions along
  const moved = new Set(files.filter((f) => WORKFLOW.test(f.path)).flatMap((f) => f.removed.map((l) => l.text.trim())));
  for (const file of files) {
    if (isTest(file) || isDoc(file)) continue;
    const gone = new Set(file.removed.map((l) => l.text.trim()));
    /** @param {Partial<Line>} line @param {string} name @param {string[]} terms */
    const add = (line, name, terms, does = "grants") =>
      found.push({ does, name, path: file.path, line: line.n, terms: [...terms, ...fileTerms(file.path)] });

    if (/(^|\/)CODEOWNERS$/.test(file.path)) {
      const line = [...file.added, ...file.removed].find((l) => l.text.trim() && !l.text.trim().startsWith("#"));
      if (line) add(line, "CODEOWNERS", ["code owner", "code owners", "codeowner"], "changes");
      continue;
    }
    const isPolicy =
      /^(json|ya?ml|tf|hcl|ts|js|py|cs|go|java|kt)$/.test(file.ext) && file.lines.some((l) => POLICY.test(l.text));
    const isRbac = /^ya?ml$/.test(file.ext) && file.lines.some((l) => RBAC.test(l.text));

    if (WORKFLOW.test(file.path) && file.status !== "removed") {
      const block = /^permissions\s*:/; // for the whole workflow, not for one job
      const lost = file.removed.find((l) => block.test(l.text));
      // without the block the token gets the default of the repository, which may be wider
      if (lost && !file.added.some((l) => block.test(l.text)))
        add({}, "permissions", ["permissions", "default"], "removes the limit on");
    }

    file.lines.forEach((l, i) => {
      if (l.type !== "+" || gone.has(l.text.trim()) || isComment(l.text, file.ext)) return;
      if (WORKFLOW.test(file.path)) {
        if (moved.has(l.text.trim())) return;
        const inline = /^\s*permissions\s*:\s*\{(.*)\}/.exec(l.text)?.[1];
        const scopes = inline
          ? [...inline.matchAll(SCOPE_INLINE)].map((m) => m[1])
          : (SCOPE.exec(l.text)?.slice(1) ?? []);
        for (const scope of scopes) add(l, `${scope}: write`, [scope, scope.replaceAll("-", " ")]);
        if (/^\s*permissions\s*:\s*["']?write-all/.test(l.text)) add(l, "write-all", ["write-all", "write all"]);
        if (
          /^\s*(?:-\s*)?pull_request_target\b/.test(l.text) ||
          /^\s*["']?on["']?\s*:.*\bpull_request_target\b/.test(l.text)
        ) {
          add(l, "pull_request_target", ["pull_request_target"], "runs on");
        }
        return;
      }
      if (isPolicy && ANY_ACTION.test(l.text))
        add(l, "every action (*)", ["every action", "all actions", "any action", "full access", "admin"]);
      const cdk = /^(ts|js|py|java|cs|go)$/.test(file.ext) && CDK_GRANT.exec(l.text);
      if (cdk) add(l, cdk[1], [cdk[1], "grant"]);
      if (isPolicy) for (const m of l.text.matchAll(ACTION)) add(l, m[1], [m[1], m[1].split(":")[0]]);
      if (file.ext === "tf") {
        const r = TERRAFORM.exec(l.text);
        if (r) add(l, `${r[1]}.${r[2]}`, [r[1], r[2], `${r[1]}.${r[2]}`]);
      }
      if (/^(tf|json|ya?ml)$/.test(file.ext) && /["'\s](0\.0\.0\.0\/0|::\/0)/.test(l.text)) {
        const above = file.lines
          .slice(Math.max(0, i - 10), i + 1)
          .filter((x) => x.type !== "-")
          .map((x) => x.text);
        const direction = above
          .reverse()
          .map((t) => /\b(ingress|egress)\b|source_ranges|cidr_?ip/i.exec(t)?.[0].toLowerCase())
          .find(Boolean);
        if (direction && direction !== "egress")
          add(l, "0.0.0.0/0", ["0.0.0.0/0", "::/0", "internet", "public", "anyone", "ingress"], "opens access to");
      }
      if (isRbac) {
        const kind = RBAC.exec(l.text)?.[1];
        if (kind) add(l, kind, [kind]);
        else if (/^\s*(?:-\s*)?verbs\s*:/.test(l.text))
          add(l, l.text.trim().replace(/^-\s*/, ""), [
            "verbs",
            ...(l.text.match(/\b(?:create|update|patch|delete|deletecollection|escalate|bind|impersonate)\b/g) ?? []),
          ]);
      }
      if (file.ext === "sql") {
        const sql = inSql(l.text);
        if (sql) add(l, sql.name, sql.terms);
      }
      if (file.ext === "rules" && /^\s*allow\s+[\w,\s]+:?/.test(l.text)) {
        add(l, l.text.trim().split(/[:;]/)[0], [
          "allow",
          ...(l.text.match(/\b(?:read|write|create|update|delete|list|get)\b/g) ?? []),
        ]);
      }
    });
  }
  return unique(found);
};
