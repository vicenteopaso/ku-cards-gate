import assert from "node:assert/strict";
import test from "node:test";

import { borrowed, copyrightHolders } from "../../src/domain/detect/borrowed.mjs";
import { deletion } from "../../src/domain/detect/deletion.mjs";
import { flag } from "../../src/domain/detect/flag.mjs";
import { detect } from "../../src/domain/detect/index.mjs";
import { contract } from "../../src/domain/detect/interface.mjs";
import { limits } from "../../src/domain/detect/limits.mjs";
import { pipeline } from "../../src/domain/detect/pipeline.mjs";
import { mentions } from "../../src/domain/detect/shared.mjs";
import { swallowed } from "../../src/domain/detect/swallowed.mjs";
import { file, names } from "../support/helpers.mjs";

const check = (run) => (path, patch, expected, more) =>
  assert.deepEqual(names(run([file(path, patch, more)])), expected, `${path}\n${patch}`);

// ---- interface

test("REQ-0002-11: interface: something in a public contract is gone or different", () => {
  const finds = check(contract);
  finds("api/openapi.yaml", `   /orders/{id}:\n-        total:\n-          type: integer`, ["openapi.yaml"]);
  finds("api/v1.json", ` "openapi": "3.1.0",\n-    "/orders": {`, ["v1.json"]);
  finds("schema.graphql", ` type Order {\n-  total: Int!\n+  total: Float!`, ["schema.graphql"]);
  finds("proto/order.proto", `-  int64 total = 3;`, ["order.proto"]);
  finds("events/asyncapi.yml", `-  order/created:`, ["asyncapi.yml"]);
  finds("schemas/order.schema.json", `-    "total": { "type": "integer" },`, ["order.schema.json"]);
  finds("package.json", `-  "main": "dist/index.js",\n+  "main": "dist/index.cjs",`, ["package.json"]);
  finds("package.json", `   "exports": {\n     ".": "./index.js",\n-    "./client": "./client.js"\n   }`, [
    "package.json",
  ]);
});

test("REQ-0002-11: interface: an answer may name the field, the path or the file", () => {
  const [f] = contract([file("api/openapi.yaml", `   /orders/{id}:\n-        total:\n-          type: integer`)]);
  for (const a of ["`total` is gone", "see openapi.yaml"]) assert.ok(mentions(a, f), a);
  assert.ok(!mentions("It is backwards compatible, only the type changed.", f));
});

test("REQ-0002-07: interface: not additions, prose, queries of a client, settings or tests", () => {
  const finds = check(contract);
  finds("api/openapi.yaml", `   /orders:\n+  /refunds:\n+    get:`, []);
  finds(
    "api/openapi.yaml",
    `-      description: All orders\n+      description: Every order\n-  version: 1.0.0\n+  version: 1.1.0`,
    [],
  );
  // seen in real projects
  finds(".github/workflows/openapi.yml", ` openapi: 3.1.0\n-  /orders:`, []);
  finds("schema.graphql", `-  rating: Float\n+  rating: Float @deprecated(reason: "Unused")`, []);
  finds("schema.graphql", ` type Order {\n   """\n-  Look up an order by ID.\n+  Look up an order.\n   """`, []);
  finds("schema.graphql", `   orderDelete(\n-    id: ID!\n+    id: ID\n   ): OrderDelete`, []);
  finds("schema.graphql", `-union Item = Page | Product\n+union Item = Page | Media | Product`, []);
  finds("order.proto", `-  int64 total = 3;\n+  int64 total = 3 [deprecated = true];`, []);
  finds("src/orders.graphql", ` query Orders {\n-  total\n }`, []);
  finds("tsconfig.json", ` "$schema": "https://json.schemastore.org/tsconfig",\n-  "strict": true`, []);
  finds("package.json", `-  "version": "1.0.0",\n+  "version": "1.1.0",\n-    "react": "18"`, []);
  finds("tests/openapi.yaml", `-  /orders:`, []);
  finds("api/new.proto", `+message Order {`, [], { status: "added" });
});

// ---- pipeline

test("REQ-0002-12: pipeline: a check that stops less than before", () => {
  const finds = check(pipeline);
  finds(".github/workflows/ci.yml", `       - run: npm run lint\n-      - run: npm run e2e`, ["ci.yml"]);
  finds(
    ".github/workflows/ci.yml",
    `       - name: e2e\n+        if: github.event.pull_request.draft == false\n         run: npm run e2e`,
    ["ci.yml"],
  );
  finds(".github/workflows/ci.yml", ` on:\n   push:\n-  pull_request:`, ["ci.yml"]);
  finds(".gitlab-ci.yml", ` test:\n+  allow_failure: true\n   script:`, [".gitlab-ci.yml"]);
  finds(".husky/pre-commit", `-npx lint-staged`, ["pre-commit"], { status: "removed" });
  finds("Dockerfile", `-USER node`, ["Dockerfile"]);
  finds("vitest.config.ts", `-      lines: 90,\n+      lines: 80,`, ["vitest.config.ts"]);
  finds("pyproject.toml", `-fail_under = 85\n+fail_under = 70`, ["pyproject.toml"]);
  finds("eslint.config.mjs", ` rules: {\n+      "no-eval": "off",`, ["eslint.config.mjs"]);
  finds("tsconfig.json", `-    "strict": true,\n+    "strict": false,`, ["tsconfig.json"]);
  finds("package.json", `   "scripts": {\n-    "typecheck": "tsc",`, ["package.json"]);
});

test("REQ-0002-07: pipeline: not new steps, new versions, stricter limits, plain settings or a changed script", () => {
  const finds = check(pipeline);
  finds(
    ".github/workflows/ci.yml",
    `-      - uses: actions/checkout@v4\n+      - uses: actions/checkout@v5\n+      - run: npm run e2e`,
    [],
  );
  finds(
    ".github/workflows/ci.yml",
    `-      - uses: actions/checkout@08c6903cd8c0fde910a37f88322edcfb5dd907a8 # v5.0.0\n+      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`,
    [],
  );
  finds(
    ".github/workflows/ci.yml",
    `+  nightly:\n+    if: github.event_name == 'schedule'\n+    steps:\n+      - run: npm run bench`,
    [],
  );
  finds("Dockerfile", `-FROM node:22\n+FROM node:24\n-COPY src src\n+COPY src ./src`, []);
  finds("vitest.config.ts", `-      lines: 80,\n+      lines: 90,`, []);
  finds("vite.config.ts", `-  plugins: [a()],\n+  plugins: [b()],`, []);
  finds("package.json", `-    "test": "jest",\n+    "test": "vitest run",`, []);
  finds("docs/ci/Dockerfile", `-USER node`, []);
  // seen in real projects
  finds(
    ".pre-commit-config.yaml",
    `-    rev: 8ff2449591c8 # frozen: 0.12.1\n+    rev: eeca16c54e09 # frozen: 0.13.5`,
    [],
  );
  finds(".github/workflows/lint.yml", `-        run: npm run lint\n+        run: npm run lint --cache`, []);
  finds(".github/workflows/issue-opened.yml", `   label:\n+    if: github.actor != 'bot'\n     runs-on: x`, []);
});

test("REQ-0002-12: pipeline: of the jobs that a job waits for, only those that are gone count", () => {
  const finds = check(pipeline);
  const ci = ".github/workflows/ci.yml";
  finds(ci, `-    needs: [a, c]\n+    needs: [a, b, c]`, []);
  finds(ci, `-    needs: [lint, e2e]\n+    needs: ["e2e", 'lint'] # sorted anew`, []);
  finds(ci, `-    needs: lint\n+    needs: [lint, e2e]`, []);
  finds(ci, `-    needs: [build-22, lint]\n+    needs: [build-24, lint]`, []);
  finds(ci, `-    needs: [lint]\n+    needs:\n+      - lint\n+      - e2e`, []);
  finds(ci, `-    needs:\n-      - lint\n-      - e2e\n+    needs: [lint, unit, e2e]`, []);
  finds(
    ".gitlab-ci.yml",
    `-  needs: ["lint"]\n+  needs:\n+    - job: lint\n+      artifacts: false\n+    - job: e2e`,
    [],
  );

  finds(ci, `-    needs: [lint, e2e]\n+    needs: [lint, unit]`, ["ci.yml"]);
  finds(ci, `-    needs: [lint, e2e]\n+    needs: lint`, ["ci.yml"]);
  finds(ci, `-    needs: [lint, e2e]`, ["ci.yml"]);
  finds(ci, `-    needs: [lint, e2e]\n+    needs: []`, ["ci.yml"]);
  const [{ terms }] = pipeline([file(ci, `-    needs: [lint, browser]\n+    needs: [lint, unit]`)]);
  assert.ok(terms.includes("browser"));
  assert.ok(!terms.includes("lint"), "an answer that names only what stayed does not name what is gone");
});

test("REQ-0002-12: pipeline: what the test and permission cards ask about is not asked twice", () => {
  const found = detect([
    file(".github/workflows/ci.yml", `       - run: npm test\n+        continue-on-error: true`),
    file(".github/workflows/release.yml", ` permissions:\n+  contents: write`),
  ]);
  assert.deepEqual(
    [names(found.test), names(found.permission), names(found.pipeline)],
    [["continue-on-error"], ["contents: write"], []],
  );
});

// ---- deletion

test("REQ-0002-13: deletion: a source file, or a name that others could use", () => {
  const finds = check(deletion);
  finds("src/legacy.ts", `-const a = 1;`, ["legacy.ts"], { status: "removed" });
  finds("src/api.ts", `-export function legacyExport() {\n-}`, ["legacyExport"]);
  finds("src/index.ts", `-export { a, b as c } from "./x";`, ["a", "c"]);
  finds("pkg/x.go", `-func (c *Client) Old() error {`, ["Old"]);
  finds("src/lib.rs", `-pub fn old() {}`, ["old"]);
  finds("src/A.java", `-  public static class Old {`, ["Old"]);
  finds("pkg/__init__.py", ` __all__ = [\n-    "old",`, ["old"]);
});

test("REQ-0002-07: deletion: not moves, renames, private names, new values, tests or generated files", () => {
  const finds = check(deletion);
  finds("src/api.ts", `-export function old() {\n+export function fresh() {`, []);
  finds("src/api.ts", `-export const LIMIT = 1;\n+export const LIMIT = 2;`, []);
  finds("src/api.ts", `-function inner() {`, []);
  finds("pkg/x.go", `-func inner() error {`, []);
  finds("app/x.py", `-def helper():`, []);
  finds("src/a.test.ts", `-export const x = 1;`, [], { status: "removed" });
  const moved = [
    file("src/a.ts", `-export const x = 1;`, { status: "removed" }),
    file("lib/b.ts", `+export const x = 1;`, { status: "added" }),
  ];
  assert.deepEqual(names(deletion(moved)), []);
});

// ---- swallowed

test("REQ-0002-14: swallowed: an error that is dropped or only logged", () => {
  const finds = check(swallowed);
  finds("src/a.ts", `+  try {\n+    await sendReceipt(order);\n+  } catch (e) {}`, ["a.ts"]);
  finds("src/a.ts", `+  } catch {\n+    // ignore\n+  }`, ["a.ts"]);
  finds("src/a.ts", `+  } catch (e) {\n+    console.error(\n+      "failed",\n+      e,\n+    );\n+  }`, ["a.ts"]);
  finds("src/a.ts", `+  await save().catch(() => {});`, ["a.ts"]);
  finds("src/a.ts", `+  void fetch("/api/x", {\n+    method: "POST",\n+  }).catch(() => undefined);`, ["a.ts"]);
  finds("app/a.py", `+    try:\n+        send(order)\n+    except Exception:\n+        pass`, ["a.py"]);
  finds("app/a.py", `+    except ValueError as e:\n+        logger.warning("x", e)\n+    return 1`, ["a.py"]);
  finds("a.go", `+	_ = store.Save(order)`, ["a.go"]);
  finds("a.rb", `+  value = Integer(x) rescue nil`, ["a.rb"]);
  finds("A.java", `+    } catch (IOException e) {\n+      e.printStackTrace();\n+    }`, ["A.java"]);
  finds("deploy.sh", `+./migrate.sh || true`, ["deploy.sh"]);
});

test("REQ-0002-14: swallowed: an answer may name what was tried", () => {
  const [f] = swallowed([file("src/a.ts", `+  try {\n+    await sendReceipt(order);\n+  } catch (e) {}`)]);
  assert.ok(mentions("If `sendReceipt` fails we carry on.", f));
  assert.ok(!mentions("Added error handling.", f));
});

test("REQ-0002-07: swallowed: not errors that are passed on, shown or handled, nor cleaning up", () => {
  const finds = check(swallowed);
  finds("src/a.ts", `+  } catch (e) {\n+    console.error(e);\n+    throw e;\n+  }`, []);
  finds("src/a.ts", `+  } catch (e) {\n+    setError(e);\n+  }`, []);
  finds("src/a.ts", `+  } catch (e) {\n+    log(e);\n+    return null;\n+  }`, []);
  finds("src/a.ts", `-  } catch (e) {}\n+    } catch (e) {}`, []);
  finds("src/a.test.ts", `+  } catch (e) {}`, []);
  // seen in real projects: a value that is looked at next, cleaning up, an error that was ignored before
  finds("src/a.ts", `+  const user = await verify(token).catch(() => null);`, []);
  finds("src/a.ts", `+  const image = await decode(file, {\n+    width: 1,\n+  }).catch(() => undefined);`, []);
  finds("src/a.ts", `+  const body = Schema.safeParse(await request.json().catch(() => null));`, []);
  finds("src/a.ts", `+  reader.cancel().catch(() => undefined);`, []);
  finds("a.go", `-	c.Abort(err) //nolint: errcheck\n+	_ = c.Abort(err)`, []);
  finds("app/a.py", `+    except ImportError:  # pragma: nocover\n+        pass\n+    return False`, []);
  finds("app/a.py", `+    except KeyError:\n+        value = default`, []);
  finds("a.go", `+	_ = file.Close()\n+	if err != nil {\n+		return err\n+	}`, []);
  finds("clean.sh", `+rm -f out.log || true\n+docker rm -f db || true`, []);
});

// ---- limits

test("REQ-0002-15: limits: a number that decides how much the system takes", () => {
  const finds = check(limits);
  finds("src/api.ts", `-const pageSize = 50;\n+const pageSize = 500;`, ["pageSize"]);
  finds("src/db.ts", `+  max_connections: 20,\n+  connectionTimeoutMillis: 2_000,`, [
    "max_connections",
    "connectionTimeoutMillis",
  ]);
  finds("src/a.ts", `+  signal: AbortSignal.timeout(5000),`, ["timeout"]);
  finds("app/settings.py", `+CELERY_MAX_RETRIES = 5`, ["CELERY_MAX_RETRIES"]);
  finds("k8s/api.yaml", `-  replicas: 2\n+  replicas: 6\n+            memory: 512Mi`, ["replicas", "memory"]);
  finds("main.go", `+	db.SetMaxOpenConns(25)`, ["SetMaxOpenConns"]);
});

test("REQ-0002-07: limits: not timers of the interface, lengths, strings, tests or workflows", () => {
  const finds = check(limits);
  finds("src/a.tsx", `+const toastTimeout = 3000;\n+  debounceTimeout: 200,`, []);
  finds("app/models.py", `+    name = models.CharField(max_length=250)`, []);
  finds("src/a.ts", `+  timeout: options.timeout,\n+  message: "timeout: 5",`, []);
  finds("src/a.test.ts", `+  timeout: 5000,`, []);
  finds(".github/workflows/ci.yml", `+    timeout-minutes: 10`, []);
  finds("src/a.ts", `-  retries: 3,\n+    retries: 3,`, []);
  // seen in real projects
  finds("main.go", `-const readTimeout = 5\n+	readTimeout = 5 // seconds`, []);
  finds("src/Table.tsx", `+  const results = data ?? { data: [], perPage: 10 };`, []);
  finds("src/a.ts", `+const RATE_LIMITED_DELAY_MS = 5_000;`, []);
  finds(".golangci.yml", `+  timeout: 5m`, []);
  finds("test_helpers.go", `+	Timeout: 5,`, []);
});

// ---- flag

test("REQ-0002-16: flag: the common libraries, and names that say so", () => {
  const finds = check(flag);
  finds("src/a.ts", `+if (client.boolVariation("new-checkout", ctx, false)) {`, ["new-checkout"]);
  finds("src/a.tsx", `+const on = useFeatureFlagEnabled('new-checkout');`, ["new-checkout"]);
  finds("src/a.ts", `+if (unleash.isEnabled("new-checkout")) {`, ["new-checkout"]);
  finds("app/a.rb", `+if Flipper.enabled?(:new_checkout, user)`, ["new_checkout"]);
  finds("app/a.py", `+if flag_is_active(request, "new_checkout"):`, ["new_checkout"]);
  finds("src/A.cs", `+if (await _featureManager.IsEnabledAsync("NewCheckout"))`, ["NewCheckout"]);
  finds("src/a.ts", `+if (process.env.FEATURE_NEW_CHECKOUT === "1") {`, ["FEATURE_NEW_CHECKOUT"]);
  finds("src/feature-flags.ts", ` export const flags = {\n+  newCheckout: false,`, ["newCheckout"]);
});

test("REQ-0002-07: flag: not a flag that was there, other settings, or a word in the code", () => {
  const finds = check(flag);
  finds("src/a.ts", `-if (flags.isEnabled("a-flag")) {\n+if (flags.isEnabled("a-flag") && ready) {`, []);
  finds("src/a.ts", `+button.isEnabled("x");\n+const features = ["a"];\n+const flagged = true;`, []);
  finds("src/a.test.ts", `+unleash.isEnabled("new-checkout")`, []);
  finds("src/a.ts", `+const ENABLE_CACHE = true;`, []);
});

// ---- borrowed

test("REQ-0002-17: borrowed: a vendored folder, a minified file, another name in the header, a source in a comment", () => {
  const vendored = borrowed([], {
    generated: [
      { path: "vendor/jsdiff/a.js", status: "added" },
      { path: "vendor/jsdiff/b.js", status: "added" },
      { path: "public/chart.min.js", status: "added" },
    ],
  });
  assert.deepEqual(names(vendored), ["vendor/jsdiff", "chart.min.js"]);
  const finds = check(borrowed);
  finds("src/diff.js", `+/*\n+ * Copyright (c) 2009 Jane Example. All rights reserved.\n+ */`, ["Jane Example"], {
    status: "added",
  });
  finds("src/a.ts", `+// adapted from https://github.com/x/y/blob/main/z.ts`, ["github.com/x/y/blob/main/z.ts"]);
  finds("src/a.ts", `+// https://stackoverflow.com/a/12345`, ["stackoverflow.com/a/12345"]);
});

test("REQ-0002-07: borrowed: not the own licence header, folders of a package manager, or links to documentation", () => {
  const own = file("src/a.go", `+// Copyright 2014 Manu Martinez-Almeida. All rights reserved.`, { status: "added" });
  const holders = copyrightHolders("The MIT License (MIT)\n\nCopyright (c) 2014 Manuel Martínez-Almeida\n");
  assert.deepEqual(names(borrowed([own], { holders })), []);
  assert.deepEqual(
    names(borrowed([file("a.ts", "+// Copyright Acme Shop", { status: "added" })], { owner: "acme" })),
    [],
  );
  const go = [
    { path: "vendor/modules.txt", status: "modified" },
    { path: "vendor/github.com/x/y/z.go", status: "added" },
  ];
  assert.deepEqual(names(borrowed([], { generated: go })), []);
  assert.deepEqual(names(borrowed([], { generated: [{ path: "dist/app.js", status: "added" }] })), []);
  // seen in real projects
  const core = file("render/pdf.go", `+// Copyright 2026 Gin Core Team. All rights reserved.`, { status: "added" });
  assert.deepEqual(names(borrowed([core], { owner: "gin-gonic" })), []);
  check(borrowed)("a.go", `-// from https://stackoverflow.com/q/1\n+// See https://stackoverflow.com/q/1.`, []);
  check(borrowed)("src/a.ts", `+// see https://docs.github.com/en/rest\n+const copyright = "Copyright 2026 Acme";`, []);
});
