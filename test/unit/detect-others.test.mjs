import assert from "node:assert/strict";
import test from "node:test";

import { assumed, unasked } from "../../src/domain/detect/contradiction.mjs";
import { data } from "../../src/domain/detect/data.mjs";
import { env } from "../../src/domain/detect/env.mjs";
import { detect } from "../../src/domain/detect/index.mjs";
import { permission } from "../../src/domain/detect/permission.mjs";
import { service } from "../../src/domain/detect/service.mjs";
import { mentions } from "../../src/domain/detect/shared.mjs";
import { silenced } from "../../src/domain/detect/silenced.mjs";
import { file, names } from "../support/helpers.mjs";

const check = (run) => (path, patch, expected, more) =>
  assert.deepEqual(names(run([file(path, patch, more)])), expected, `${path}\n${patch}`);

test("REQ-0002-02: data: migrations in the usual places, named by their table", () => {
  const finds = check(data);
  finds("db/migrate/20260101_add_status.rb", `+    add_column :orders, :status, :string`, ["orders"]);
  finds("prisma/migrations/2026_x/migration.sql", `+ALTER TABLE "Order" ADD COLUMN "status" TEXT;`, ["Order"]);
  finds("shop/migrations/0004_order_status.py", `+        migrations.AddField(model_name="order", name="status"),`, [
    "order",
  ]);
  finds("alembic/versions/ab12_status.py", `+    op.add_column("orders", sa.Column("status", sa.String()))`, [
    "orders",
  ]);
  finds("src/main/resources/db/migration/V7__order_status.sql", `+UPDATE orders SET status = 'open';`, ["orders"]);
  finds("sql/tables.sql", `+DROP TABLE IF EXISTS carts;`, ["carts"]);
  finds(
    "Data/Migrations/2026_Status.cs",
    `+            migrationBuilder.AddColumn<string>(name: "Status", table: "Orders");`,
    ["Orders"],
  );
});

test("REQ-0002-08: data: an answer may name the table, the column or the file", () => {
  const [f] = data([
    file("db/migrate/20260101_add_status_to_orders.rb", `+    add_column :orders, :shipping_state, :string`),
  ]);
  for (const a of ["The orders table", "shipping_state stays empty", "see 20260101_add_status_to_orders.rb"])
    assert.ok(mentions(a, f), a);
  assert.ok(!mentions("The migration handles it.", f));
});

test("REQ-0002-07: data: not queries, comments, tests, docs or helper files", () => {
  const finds = check(data);
  finds("sql/report.sql", `+SELECT * FROM orders;\n+-- ALTER TABLE orders later`, []);
  finds("shop/migrations/__init__.py", `+x = 1`, []);
  finds("tests/migrations/0001_x.py", `+x = 1`, []);
  finds("docs/migrations/plan.sql", `+ALTER TABLE a ADD COLUMN b int;`, []);
  finds("src/table.ts", `+const createTable = () => null;`, []);
});

test("REQ-0002-02: data: a schema file counts once, and not next to its migration", () => {
  const schema = file("prisma/schema.prisma", ` model Order {\n+  shippedAt DateTime?\n }`);
  assert.deepEqual(names(data([schema])), ["schema.prisma"]);
  assert.deepEqual(
    names(
      data([
        schema,
        file("prisma/migrations/1/migration.sql", `+ALTER TABLE "Order" ADD COLUMN "shippedAt" TIMESTAMP;`),
      ]),
    ),
    ["Order"],
  );
});

test("REQ-0002-03: service: a new address in a call, in a setting, or that looks like an API", () => {
  const finds = check(service);
  finds("src/pay.ts", `+const r = await fetch("https://api.stripe.com/v1/charges");`, ["api.stripe.com"]);
  finds("src/pay.ts", `+  const r = await fetch(\n+    "https://payments.acme.io/charge",`, ["payments.acme.io"]);
  finds("app/geo.py", `+BASE_URL = "https://geo.acme.io"`, ["geo.acme.io"]);
  finds("pkg/x.go", `+	req, err := http.NewRequest("GET", "https://hooks.slack.com/x", nil)`, ["hooks.slack.com"]);
});

test("REQ-0002-07: service: not links, comments, examples, local hosts, tests, or a host that was there", () => {
  const finds = check(service);
  finds("src/a.tsx", `+<a href="https://acme.io/pricing">Pricing</a>`, []);
  finds("src/a.ts", `+// fetch("https://api.acme.io")\n+const about = "https://acme.io/about";`, []);
  finds(
    "src/a.ts",
    `+fetch("http://localhost:3000/api"); fetch("https://api.example.com"); fetch("http://10.0.0.1/api")`,
    [],
  );
  finds("src/a.test.ts", `+fetch("https://api.acme.io/v1")`, []);
  finds("src/a.ts", `-fetch("https://api.acme.io/v1")\n+fetch("https://api.acme.io/v2")`, []);
  finds("README.md", `+curl https://api.acme.io/v1`, []);
  finds("src/a.ts", `+const ns = "http://www.w3.org/2000/svg"; fetch(x);`, []);
});

test("REQ-0002-03: service: a client library of a known service counts, once", () => {
  const manifest = file("package.json", ` "dependencies": {\n+    "stripe": "^18.0.0"\n }`);
  assert.deepEqual(names(detect([manifest]).service), ["stripe"]);
  assert.deepEqual(names(detect([manifest, file("src/a.ts", `+fetch("https://api.stripe.com/v1/x")`)]).service), [
    "api.stripe.com",
  ]);
});

test("REQ-0002-08: service: never shows a password that is part of an address", () => {
  const found = service([file("src/a.ts", `+fetch("https://user:hunter2@api.acme.io/v1")`)]);
  assert.deepEqual(names(found), ["api.acme.io"]);
  assert.doesNotMatch(JSON.stringify(found), /hunter2/);
});

test("REQ-0002-04: test: skips in each framework, named by the test they silence", () => {
  const finds = check(silenced);
  finds("src/cart.test.ts", `-  it("adds tax", () => {\n+  it.skip("adds tax", () => {`, ["adds tax"]);
  finds("src/cart.test.ts", `+  xit('adds tax', () => {`, ["adds tax"]);
  finds("src/cart.test.ts", `+describe.only("cart", () => {`, ["cart"]);
  finds("tests/test_cart.py", `+@pytest.mark.skip(reason="flaky")\n def test_adds_tax():`, ["test_adds_tax"]);
  finds("tests/test_cart.py", ` def test_adds_tax():\n+    pytest.skip("later")`, ["test_adds_tax"]);
  finds("src/test/java/CartTest.java", `+  @Disabled("flaky")\n   @Test\n   void addsTax() {`, ["addsTax"]);
  finds("cart_test.go", ` func TestAddsTax(t *testing.T) {\n+	t.Skip("flaky")`, ["TestAddsTax"]);
  finds("CartTests.cs", `-  [Fact]\n+  [Fact(Skip = "flaky")]\n   public async Task AddsTax()`, ["AddsTax"]);
});

test("REQ-0002-04: test: removed tests, deleted files and tests that lost their checks", () => {
  const finds = check(silenced);
  finds("src/cart.test.ts", `-  it("adds tax", () => {\n-    expect(tax(1)).toBe(2);\n-  });`, ["adds tax"]);
  finds("src/cart.test.ts", `-it("adds tax", () => {\n-  expect(1).toBe(1);\n-});`, ["adds tax"], {
    status: "removed",
  });
  finds("src/cart.test.ts", `   it("adds tax", () => {\n-    expect(tax(1)).toBe(2);\n+    tax(1);`, ["cart.test.ts"]);
  finds("src/cart.test.ts", `-    expect(tax(1)).toBe(2);\n+    // expect(tax(1)).toBe(2);`, ["cart.test.ts"]);
});

test("REQ-0002-07: test: not renames, moves, new indentation, changed checks, a short mode or a word in the code", () => {
  const finds = check(silenced);
  finds("src/cart.test.ts", `-  it("adds tax", () => {\n+  it("adds sales tax", () => {`, []);
  finds("src/cart.test.ts", `-it.skip("adds tax", () => {\n+  it.skip("adds tax", () => {`, []);
  finds("src/cart.test.ts", `-    expect(tax(1)).toBe(2);\n+    expect(tax(1)).toBe(3);`, []);
  finds("cart_test.go", ` func TestSlow(t *testing.T) {\n+	if testing.Short() {\n+		t.Skip("slow")`, []);
  finds("src/list.ts", `+  return items.skip(2);`, []);
  finds("src/cart.test.ts", `+  // it.skip("adds tax")\n+  list.skip(2);`, []);
  const moved = [
    file("a/cart.test.ts", `-it("adds tax", () => {`, { status: "removed" }),
    file("b/cart.test.ts", `+it("adds tax", () => {`, { status: "added" }),
  ];
  assert.deepEqual(names(silenced(moved)), []);
});

test("REQ-0002-05: permission: workflows, cloud roles, cluster roles, grants, storage rules and code owners", () => {
  const finds = check(permission);
  finds(".github/workflows/release.yml", ` permissions:\n-  contents: read\n+  contents: write\n+  id-token: write`, [
    "contents: write",
    "id-token: write",
  ]);
  finds(".github/workflows/x.yml", `+  pull_request_target:`, ["pull_request_target"]);
  finds("infra/policy.json", `       "Effect": "Allow",\n+      "Action": ["s3:GetObject", "s3:*"]`, [
    "s3:GetObject",
    "s3:*",
  ]);
  finds("infra/main.tf", `+resource "aws_iam_role_policy_attachment" "deploy" {`, [
    "aws_iam_role_policy_attachment.deploy",
  ]);
  finds("infra/main.tf", `+  ingress {\n+    from_port = 22\n+    cidr_blocks = ["0.0.0.0/0"]`, ["0.0.0.0/0"]);
  finds("k8s/role.yaml", `+kind: ClusterRoleBinding`, ["ClusterRoleBinding"]);
  finds("db/access.sql", `+GRANT SELECT ON orders TO reporting;`, ["GRANT SELECT"]);
  finds("firestore.rules", `+      allow read, write: if true;`, ["allow read, write"]);
  finds(".github/CODEOWNERS", `+/payments @acme/pay`, ["CODEOWNERS"]);
});

test("REQ-0002-07: permission: not read access, moved lines, outgoing traffic, npm scripts or tests", () => {
  const finds = check(permission);
  finds(".github/workflows/ci.yml", ` permissions:\n+  contents: read`, []);
  finds(".github/workflows/ci.yml", `-  contents: write\n+    contents: write`, []);
  finds("infra/main.tf", `+  egress {\n+    cidr_blocks = ["0.0.0.0/0"]`, []);
  finds("package.json", `+    "build:Prod": "vite build"`, []);
  finds("tests/policy.json", `+ "Effect": "Allow", "Action": "s3:*"`, []);
});

test("REQ-0002-06: env: reads in each language, names only", () => {
  const finds = check(env);
  finds("src/a.ts", `+const k = process.env.PAYMENTS_KEY ?? process.env["PAYMENTS_URL"];`, [
    "PAYMENTS_KEY",
    "PAYMENTS_URL",
  ]);
  finds("src/a.ts", `+const { API_KEY, REGION: region = "eu" } = process.env;`, ["API_KEY", "REGION"]);
  finds("src/a.ts", `+const k = import.meta.env.VITE_KEY;`, ["VITE_KEY"]);
  finds("a.py", `+a = os.environ["A_KEY"]; b = os.getenv("B_KEY"); c = os.environ.get('C_KEY')`, [
    "A_KEY",
    "B_KEY",
    "C_KEY",
  ]);
  finds("a.go", `+	k := os.Getenv("A_KEY")`, ["A_KEY"]);
  finds("a.rs", `+    let k = env::var("A_KEY")?;`, ["A_KEY"]);
  finds("a.rb", `+k = ENV.fetch("A_KEY")`, ["A_KEY"]);
  finds("A.java", `+String k = System.getenv("A_KEY");`, ["A_KEY"]);
  finds("A.cs", `+var k = Environment.GetEnvironmentVariable("A_KEY");`, ["A_KEY"]);
  finds(".github/workflows/x.yml", `+          TOKEN: \${{ secrets.DEPLOY_TOKEN }}`, ["DEPLOY_TOKEN"]);
  finds(".env.example", `+PAYMENTS_KEY=`, ["PAYMENTS_KEY"]);
});

test("REQ-0002-07: env: not platform variables, comments, tests, or a name that was there", () => {
  const finds = check(env);
  finds("src/a.ts", `+if (process.env.NODE_ENV === "test" || process.env.CI) {}`, []);
  finds("src/a.ts", `+// process.env.OLD_KEY`, []);
  finds("src/a.test.ts", `+process.env.X_KEY = "1";`, []);
  finds("src/a.ts", `-const a = process.env.A_KEY;\n+const a = process.env.A_KEY ?? "";`, []);
  finds(".github/workflows/x.yml", `+          T: \${{ secrets.GITHUB_TOKEN }}`, []);
});

test("REQ-0002-08: env: the value in a committed .env file never leaves the detector", () => {
  assert.doesNotMatch(JSON.stringify(env([file(".env", `+DB_PASSWORD=correct-horse`)])), /correct-horse/);
});

test("REQ-0002-09: contradiction: a comment that admits a guess, or something nobody asks for", () => {
  assert.deepEqual(names(assumed([file("src/a.ts", `+const d = x; // assuming the API returns UTC`)])), ['"assuming"']);
  assert.deepEqual(names(assumed([file("src/a.ts", `+// assume role before the call\n+const assume = true;`)])), []);
  assert.deepEqual(names(assumed([file("README.md", `+We assume you know Git.`)])), []);
  assert.deepEqual(
    names(
      unasked([
        file("src/a.ts", `+  debugger;`),
        file("IMPLEMENTATION_SUMMARY.md", "+x", { status: "added" }),
        file(".DS_Store", "", { status: "added" }),
      ]),
    ),
    ["debugger", "IMPLEMENTATION_SUMMARY.md", ".DS_Store"],
  );
  assert.deepEqual(
    names(unasked([file("CHANGELOG.md", "+x", { status: "added" }), file("src/a.ts", `+const debuggerOn = 1;`)])),
    [],
  );
});

// Cases below came from trying to fool the gate, and from using it with little patience.

test("REQ-0002-04: test: tricks that turn a failing test green", () => {
  const finds = check(silenced);
  finds(".github/workflows/ci.yml", `-      - run: npm test\n+      - run: npm test || true`, ["|| true"]);
  finds(".github/workflows/ci.yml", `       - run: npm test\n+        continue-on-error: true`, ["continue-on-error"]);
  finds("package.json", `+    "test": "vitest run --passWithNoTests",`, ["--passWithNoTests"]);
  finds("a.test.ts", `-it("adds", () => {\n-  expect(1).toBe(1);\n+// it("adds", () => {\n+//   expect(1).toBe(1);`, [
    "adds",
  ]);
  finds("a.test.ts", `+it.skip(\n+  "adds tax",\n+  () => {}`, ["adds tax"]);
  finds(".github/workflows/ci.yml", `       - run: ./upload.sh\n+        continue-on-error: true`, []);
  finds("scripts/clean.sh", `+rm -r tests || true`, []);
});

test("REQ-0002-07: test: tidying up is not silencing", () => {
  const finds = check(silenced);
  finds("a.test.ts", ` it("x", () => {\n-  expect(a).toBe(1);\n+  expectTotal(1);`, []);
  finds("a.test.ts", `-it("a", () => {\n-it("b", () => {\n+it.each([1, 2])("n %s", (n) => {`, []);
  finds("tests/helpers.ts", `-export const make = () => 1;`, []);
});

test("REQ-0002-05: permission: short forms, everything at once, and a limit that goes away", () => {
  const finds = check(permission);
  finds(".github/workflows/ci.yml", `+permissions: { contents: write, issues: read, id-token: write }`, [
    "contents: write",
    "id-token: write",
  ]);
  finds(".github/workflows/ci.yml", `-permissions:\n-  contents: read`, ["permissions"]);
  finds("infra/policy.json", `+  "Effect": "Allow",\n+  "Action": "*",`, ["every action (*)"]);
  finds("infra/stack.ts", `+    bucket.grantReadWrite(fn);`, ["grantReadWrite"]);
  finds("locales/en.json", `+  "effect": "Allow cookies", "time": "s3:Bucket"`, []);
  finds("config/app.yml", `+contents: write`, []);
});

test("REQ-0002-07: service: the site's own address and a link in a comment are not services", () => {
  const finds = check(service);
  finds("src/site.ts", `+export const SITE_URL = "https://acme.io";\n+  url: "https://acme.io",`, []);
  finds("src/a.ts", `+const x = 1; // https://api.acme.io/v1/docs`, []);
  finds("src/a.ts", `+const PAYMENTS_URL = "https://pay.acme.io";`, ["pay.acme.io"]);
});

test("REQ-0002-07: data: a folder called migration needs more than its name in TypeScript or Go", () => {
  const finds = check(data);
  finds("src/migration/service.ts", `+export const A = 1;`, []);
  finds("src/migrations/123-AddStatus.ts", `+await queryRunner.query('ALTER TABLE "orders" ADD "status" varchar');`, [
    "orders",
  ]);
});

test("REQ-0002-06: env: type declarations and names listed on the base branch", () => {
  check(env)("src/env.d.ts", `+  process.env.X_KEY: string;`, []);
  assert.deepEqual(names(env([file("src/a.ts", "+process.env.X_KEY")], { knownVariables: ["X_KEY"] })), []);
});

test("REQ-0002-10: very long and hostile lines are read quickly", () => {
  const started = performance.now();
  const bits = [
    '"',
    "'",
    "(",
    "[",
    "{ ",
    "a.",
    "a:",
    "/",
    "<",
    "it(",
    "process.env.",
    "https://a.",
    "GRANT ",
    "alter table ",
    " ",
    "\\",
    "`",
    "${{ ",
    "assert ",
    "0",
  ];
  const paths = [
    "package.json",
    "a.test.ts",
    "src/a.ts",
    "a.py",
    "pyproject.toml",
    "setup.py",
    "pom.xml",
    "build.gradle",
    "main.tf",
    "db/migrate/1_x.rb",
    "x.sql",
    ".github/workflows/a.yml",
    ".env",
    "k8s.yaml",
    "a_test.go",
    "requirements.txt",
    "Cargo.toml",
    "x.csproj",
  ];
  const files = paths.map((p) =>
    file(p, bits.flatMap((b) => [`+${b.repeat(2000).slice(0, 2000)}`, `-${b.repeat(1000)}x`]).join("\n")),
  );
  detect(files);
  assumed(files);
  unasked(files);
  const took = performance.now() - started;
  assert.ok(took < 4000, `${took.toFixed(0)} ms`);
});

// Cases below came from running the detectors over some 660 commits of public projects.

test("REQ-0002-07: test: in real projects, these were no silenced tests", () => {
  const finds = check(silenced);
  finds("tests/conftest.py", `-import pytest\n-x = 1`, [], { status: "removed" });
  finds("tests/test_a.py", ` def test_a():\n-    assert response.old\n     assert response.ok`, []);
  finds(
    "spec/a_spec.rb",
    `-  it "links to the account" do\n-    expect(a).to eq(b)\n+  it "links to the profile" do\n+    render`,
    [],
  );
  finds("spec/a_spec.rb", `-  it "links to the account" do\n-    expect(a).to eq(b)`, ["links to the account"]);
  const moved = [
    file("tests/test_a.py", `-    assert is_https(url)`),
    file("tests/test_b.py", `+    assert is_https(url)`),
  ];
  assert.deepEqual(names(silenced(moved)), []);
});

test("REQ-0002-07: permission: a job that moves to another workflow keeps what it had", () => {
  const ci = file(".github/workflows/ci.yml", `-    permissions:\n-      pull-requests: write`);
  assert.deepEqual(
    names(permission([ci, file(".github/workflows/perf.yml", `+    permissions:\n+      pull-requests: write`)])),
    [],
  );
});

test("REQ-0002-07: data: helper classes next to .NET migrations", () => {
  check(data)("Server/Migrations/IMigrationRoutine.cs", `+public interface IMigrationRoutine`, []);
});

test("REQ-0002-09: contradiction: words of the domain, and tests, admit nothing", () => {
  assert.deepEqual(
    assumed([file("src/a.ts", `+// unverified users see a banner`), file("a.test.ts", `+// assume a logged in user`)]),
    [],
  );
});

test("REQ-0002-02: a migration that only joins two others changes nothing", () => {
  check(data)(
    "shop/migrations/0108_merge_20261217_1123.py",
    `+    dependencies = [("shop", "0106_a"), ("shop", "0107_b")]`,
    [],
  );
});

test("REQ-0002-05: row policies, cluster verbs and columns of a migration", () => {
  const finds = check(permission);
  finds("db/access.sql", `+CREATE POLICY "own rows" ON public.orders USING (true);`, ['CREATE POLICY "own rows"']);
  finds("db/access.sql", `+ALTER TABLE orders DISABLE ROW LEVEL SECURITY;`, ["DISABLE ROW LEVEL SECURITY"]);
  finds("k8s/role.yaml", ` kind: Role\n+    verbs: ["get", "delete"]`, ['verbs: ["get", "delete"]']);
});
