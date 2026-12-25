import assert from "node:assert/strict";
import test from "node:test";

import { dependency } from "../../src/domain/detect/dependency.mjs";
import { mentions } from "../../src/domain/detect/shared.mjs";
import { file, names } from "../support/helpers.mjs";

const finds = (path, patch, expected, ctx) => assert.deepEqual(names(dependency([file(path, patch)], ctx)), expected);

test("REQ-0002-01: npm: a new package in any dependency section", () => {
  finds(
    "package.json",
    `
   "dependencies": {
+    "date-fns": "^4.1.0",
     "react": "^19.0.0"
   },
   "devDependencies": {
+    "@types/node": "24.0.0"
   }`,
    ["date-fns", "@types/node"],
  );
});

test("REQ-0002-01: npm: the section can come from the hunk header, or be missing", () => {
  finds(
    "web/package.json",
    `@@ -20,6 +20,7 @@ "dependencies": {\n     "react": "^19.0.0",\n+    "zod": "^4.0.0",\n     "zustand": "5"`,
    ["zod"],
  );
  finds("package.json", `@@ -20,6 +20,7 @@\n     "react": "^19.0.0",\n+    "zod": "^4.0.0",`, ["zod"]);
});

test("REQ-0002-07: npm: not a new version, a script, an engine, a local package or the package's own version", () => {
  finds(
    "package.json",
    `
-  "version": "1.0.0",
+  "version": "1.1.0",
   "scripts": {
+    "zod": "1.0 is not a version here"
   },
   "engines": {
+    "node": ">=24"
   },
   "dependencies": {
-    "react": "^18.0.0",
+    "react": "^19.0.0",
+    "@acme/ui": "workspace:*",
+    "shared": "file:../shared"
   }`,
    [],
  );
});

test("REQ-0002-07: npm: a package that moves between sections or manifests is not new", () => {
  finds(
    "package.json",
    `
   "dependencies": {
+    "tslib": "2.0.0"
   },
   "devDependencies": {
-    "tslib": "2.0.0"
   }`,
    [],
  );
  const from = file("a/package.json", ` "dependencies": {\n-    "zod": "4.0.0"\n }`);
  const to = file("b/package.json", ` "dependencies": {\n+    "zod": "4.0.0"\n }`);
  assert.deepEqual(names(dependency([from, to])), []);
});

test("REQ-0002-01: python: requirements, pyproject (PEP 621 and Poetry) and Pipfile", () => {
  finds(
    "requirements-dev.txt",
    `
+# tools
+-r base.txt
+httpx[http2]>=0.28  # client
+Ruamel_YAML==0.18
-boto3==1.0
+boto3==1.1`,
    ["httpx", "ruamel-yaml"],
  );
  finds(
    "pyproject.toml",
    `
 [project]
 name = "x"
+keywords = ["fast"]
 dependencies = [
+  "pydantic>=2",
   "requests",
 ]
 [project.optional-dependencies]
+dev = ["pytest>=8"]
 [tool.ruff]
+select = ["E", "F"]`,
    ["pydantic", "pytest"],
  );
  finds(
    "pyproject.toml",
    `
 [tool.poetry.dependencies]
+python = "^3.13"
+rich = "^14"
+mine = { path = "../mine" }`,
    ["rich"],
  );
  finds("Pipfile", ` [packages]\n+flask = "*"\n [requires]\n+python_version = "3.13"`, ["flask"]);
});

test("REQ-0002-01: go: direct requirements, not indirect ones and not a new major version", () => {
  finds(
    "go.mod",
    `
 require (
+	github.com/go-chi/chi/v5 v5.2.0
+	golang.org/x/net v0.30.0 // indirect
-	github.com/jackc/pgx/v4 v4.18.0
+	github.com/jackc/pgx/v5 v5.7.0
 )
+replace example.com/a => ../a`,
    ["github.com/go-chi/chi"],
  );
});

test("REQ-0002-01: rust: tables, inline tables and a table of its own; not path or workspace", () => {
  finds(
    "Cargo.toml",
    `
 [dependencies]
+serde = { version = "1", features = ["derive"] }
+mine = { path = "../mine" }
+shared = { workspace = true }
 [dev-dependencies]
+insta = "1.40"
+[dependencies.tokio]
+version = "1"
 [package]
+edition = "2024"`,
    ["serde", "insta", "tokio"],
  );
});

test("REQ-0002-01: ruby: Gemfile and gemspec", () => {
  finds("Gemfile", `+gem "sidekiq", "~> 8"\n+gem "mine", path: "../mine"\n-gem 'rails', '7'\n+gem 'rails', '8'`, [
    "sidekiq",
  ]);
  finds("x.gemspec", `+  spec.add_dependency "faraday", ">= 2"`, ["faraday"]);
});

test("REQ-0002-01: java: Maven, Gradle and version catalogs", () => {
  finds(
    "pom.xml",
    `
+    <dependency>
+      <groupId>com.zaxxer</groupId>
+      <artifactId>HikariCP</artifactId>
+      <version>6.2.1</version>
+    </dependency>
     <plugin>
+      <artifactId>maven-jar-plugin</artifactId>
     </plugin>`,
    ["com.zaxxer:HikariCP"],
  );
  finds(
    "app/build.gradle.kts",
    `
+    implementation("com.squareup.okhttp3:okhttp:4.12.0")
+    testImplementation(platform("org.junit:junit-bom:5.11.0"))
+    implementation(libs.retrofit)
+    implementation(project(":core"))
-    api("a.b:c:1")
+    api("a.b:c:2")`,
    ["com.squareup.okhttp3:okhttp", "org.junit:junit-bom"],
  );
  finds(
    "gradle/libs.versions.toml",
    `+retrofit = { module = "com.squareup.retrofit2:retrofit", version.ref = "retrofit" }\n+retrofit = "2.11.0"`,
    ["com.squareup.retrofit2:retrofit"],
  );
});

test("REQ-0002-01: .NET: project files and central package versions", () => {
  finds(
    "src/App.csproj",
    `+    <PackageReference Include="Polly" Version="8.5.0" />\n-    <PackageReference Include="Serilog" Version="3" />\n+    <PackageReference Include="Serilog" Version="4" />`,
    ["Polly"],
  );
  finds("Directory.Packages.props", `+    <PackageVersion Include="Dapper" Version="2.1.0" />`, ["Dapper"]);
});

test("REQ-0002-01: actions from elsewhere count, GitHub's own and the owner's do not", () => {
  finds(
    ".github/workflows/ci.yml",
    `
+      - uses: actions/checkout@abc
+      - uses: acme/internal@v1
+      - uses: docker/build-push-action@abc
+      - uses: ./local
-      - uses: codecov/codecov-action@v4
+      - uses: codecov/codecov-action@v5`,
    ["docker/build-push-action"],
    { owner: "Acme" },
  );
});

test("REQ-0002-08: an answer may use the short name, but not a longer one that contains it", () => {
  const [d] = dependency([file("package.json", ` "dependencies": {\n+    "react": "19"\n }`)]);
  assert.ok(mentions("Added `react`, kept by Meta.", d));
  assert.ok(mentions("React.", d));
  const [fns] = dependency([file("package.json", ` "dependencies": {\n+    "date-fns": "4"\n }`)]);
  assert.ok(mentions("Added date fns.", fns));
  assert.ok(!mentions("Added react-dom.", d));
  assert.ok(!mentions("Added preact.", d));
  const [types] = dependency([file("package.json", ` "dependencies": {\n+    "@types/node": "24"\n }`)]);
  assert.ok(mentions("the node types from @types/node", types));
});

test("REQ-0002-07: npm: other settings with a version or an address in them", () => {
  finds("package.json", `+  "homepage": "https://acme.io/api",\n+  "license": "MIT"`, []);
  finds("package.json", ` "overrides": {\n+    "foo": "1.2.3"\n }`, []);
  finds("package.json", `   "volta": {\n+    "node": "24.0.0"\n   }`, []);
});

test("REQ-0002-01: npm: a lookalike in place of a known package is new", () => {
  finds("package.json", ` "dependencies": {\n-    "react": "19.0.0"\n+    "raect": "19.0.0"\n }`, ["raect"]);
  finds("package.json", `+  "dependencies": { "left-pad": "1.0.0" }`, ["left-pad"]);
});

test("REQ-0002-01: python: setup.py, and packages straight from Git", () => {
  finds("setup.py", `+    python_requires=">=3.12",\n+    install_requires=["rich>=13", "httpx"],`, ["rich"]);
  finds("requirements.txt", `+git+https://github.com/x/tool.git@main`, ["tool"]);
});

test("REQ-0002-07: packages of the owner, and dates that look like versions", () => {
  finds("package.json", ` "dependencies": {\n+    "@acme/ui": "*",\n+    "@other/ui": "*"\n }`, ["@other/ui"], {
    owner: "acme",
  });
  finds("go.mod", `+	github.com/Acme/kit v1.0.0`, [], { owner: "acme" });
  finds("pyproject.toml", ` django = "2026-10-06T13:02:00Z"\n+certifi = "2026-10-18T16:21:08Z"`, []);
});
