# What the gate detects

The gate reads added and removed lines and compares them with simple patterns. It does not run or parse the code. Where a rule had to choose, it prefers a missed case to a false alarm: people stop reading a check that is often wrong.

- [Which files are read](#which-files-are-read)
- [The cards the diff triggers](#the-cards-the-diff-triggers)
- [When an answer names the right thing](#when-an-answer-names-the-right-thing)
- [When "nothing" is contradicted](#when-nothing-is-contradicted)
- [Ways around it](#ways-around-it)
- [How it was tried](#how-it-was-tried)

## Which files are read

Every changed file, except:

- lock files, `node_modules/`, `vendor/`, `third_party/`, `dist/`, `.yarn/`, minified files, source maps and snapshots;
- whatever you list under `ignore`.

Lines longer than 2,000 characters are read up to that point. Files with tests are read only for KU-04 and for new dependencies. Documentation and examples (`docs/`, `examples/`, `*.md`) do not trigger KU-02, KU-03, KU-05 or KU-06.

**Large diffs.** GitHub leaves out the patch of a very large file. The gate then reads the file from both commits and compares the lines, up to 5 MB. If any file cannot be read, or the pull request changes more than 3,000 files (GitHub lists no more), the result is "Not checked", and in `block` mode the check fails.

## The cards the diff triggers

### KU-01 New dependency

**Detected:** a new name in `package.json` (all dependency sections), `requirements*.txt` and `requirements/*.txt`, `pyproject.toml` (standard and Poetry), `Pipfile`, `setup.py` and `setup.cfg` (names with a version), `go.mod`, `Cargo.toml`, `Gemfile`, `*.gemspec`, `pom.xml`, `*.gradle` and `*.gradle.kts`, version catalogs (`*.versions.toml`), .NET project files, `Directory.Packages.props`, `packages.config`. Also a new action in a workflow, unless it is from `actions`, `github` or the owner of the repository.

**Not a new dependency:** another version of the same package, a local package (`workspace:`, `file:`, `path`), a package of the owner of the repository (`@owner/…`, `github.com/owner/…`), an indirect Go module, a package that only moved from one manifest to another.

**Missed:** container images, scripts from a CDN, tools installed in a shell script or with `npx`, Maven plugins, `requires` in `setup.py` without a version, other ecosystems such as PHP, Swift and Elixir.

**False alarms to expect:** a package that another manifest in a monorepo already has.

### KU-02 Data or schema change

**Detected:** a change to a file in `db/migrate`, `migrations`, `alembic/versions`, `drizzle`, or named like a Flyway migration; SQL files that create, alter, drop, rename or truncate a table or column; `schema.prisma`, `db/schema.rb` and `structure.sql` when no migration comes with them. In JavaScript, TypeScript, Go, Java, Kotlin and C# the folder name is not enough: the change has to name a table, or the file has to start with a number.

**Missed:** models in code without a migration, NoSQL collections, message formats, files on disk, changes to what a column means.

**False alarms to expect:** a brand new table. There is no old data, but the question is quick to answer.

### KU-03 New external service

**Detected:** a new host in an address on an added line of code or configuration, if the line or the two before it make a call (`fetch`, `axios`, `requests`, `http.NewRequest`, `HttpClient`, `curl` and others), if the line assigns it to a base URL, endpoint, webhook or `..._URL`, or if the address looks like an API (`api.` or `/v1/`, for example). Also a new dependency that is the client library of a well-known service. The list is short: Stripe, Twilio, OpenAI, Anthropic, Resend, SendGrid, Slack, Firebase, Supabase, Algolia, AWS, Google Cloud, Sentry, Plaid, Auth0, Contentful.

**Not a service:** links, comments, local and private addresses, `example.com`, schema and documentation hosts, code hosts and package registries, names such as `SITE_URL`.

**Missed:** hosts put together from parts or read from a variable, client libraries not on the list, databases and queues, new endpoints on a host the diff already showed.

**False alarms to expect:** a host that the repository already calls in a file the diff does not touch.

### KU-04 Silenced test

**Detected:**

- skips: `it.skip`, `xit`, `skipIf`, `.fails` and relatives, `.only` (it silences all the others); `pytest.mark.skip`, `skipif`, `xfail`, `unittest.skip`; `@Disabled`, `@Ignore`; `t.Skip`; `[Fact(Skip = ...)]`, `[Ignore]`; Rust's `#[ignore]`;
- removed tests: a deleted test file, or more tests removed from a file than added to it;
- tests without checks: a place in a test file where assertions go away and the diff shows none that stay or are new;
- a test command in a workflow, `package.json` or `Makefile` that may now fail (`|| true`, `--passWithNoTests`, `continue-on-error`).

**Not silencing:** a renamed or moved test, a deleted helper file, several tests merged into one with a table of cases, a skip in Go behind `testing.Short()`, a changed assertion.

**Missed:** an early `return`, a weaker assertion in place of a strict one, one assertion of several that goes away, updated snapshots, a test excluded in the settings of the test runner, a lower coverage limit.

**False alarms to expect:** tests removed together with the feature they tested. A skip that depends on the platform.

### KU-05 Permission change

**Detected:** `write` permissions and `pull_request_target` in workflows, or a `permissions` block for the whole workflow that goes away; actions in an `Allow` statement of a cloud policy, `"Action": "*"`, `grantRead` and relatives in AWS CDK; IAM, bucket policy and role resources in Terraform; incoming traffic from `0.0.0.0/0`; Kubernetes roles, role bindings and `verbs`; `GRANT`, `CREATE POLICY` and `DISABLE ROW LEVEL SECURITY` in SQL files; `allow` in Firebase rules; `CODEOWNERS`.

**Missed:** **roles and checks in application code**, such as a removed `requireAdmin`. This is the largest gap. Also file permissions, OAuth scopes, CORS, and settings changed outside the repository.

**Not a wider access:** `read` permissions, a job that moves to another workflow with its permissions, outgoing traffic.

**False alarms to expect:** a cloud policy that moves from one file to another, or that replaces a wider one.

### KU-06 New variable or secret

**Detected:** a name that is new to the diff, read in JavaScript, TypeScript, Python, Go, Rust, Ruby, Java or .NET, used as `secrets.X` or `vars.X` in a workflow, or added to a `.env` file or its example.

**Not new:** variables the platform sets (`CI`, `NODE_ENV`, `PORT`, `GITHUB_*`), and names that the base branch lists in `.env.example`, `.env.sample` or `.env.template` in the root of the repository.

**Missed:** a name built at run time, a schema that lists variables (`z.object({ API_KEY: ... })`), shell scripts, Compose files, settings files that are not `.env`.

**False alarms to expect:** a variable the repository already uses elsewhere and that no example file lists. Listing it there helps the next person too.

## When an answer names the right thing

Upper and lower case do not matter, and only whole words count: `react` is not found in `react-dom`. These names are accepted:

| Card | Accepted |
| --- | --- |
| KU-01 | the package, with or without its scope or group |
| KU-02 | the table, a column, or the file |
| KU-03 | the host, its domain, or the name in it (`api.stripe.com`, `stripe.com`, `stripe`) |
| KU-04 | the test, or its file |
| KU-05 | the permission or role, a part of it such as `contents`, or the file |
| KU-06 | the variable |

With one to five findings each has to be named. With more, five are enough.

This is generous on purpose. "I changed the contents of the page" names the permission `contents: write` by accident, and the gate accepts it.

## When "nothing" is contradicted

A bare "nothing" (also "none", "no", "not that I know of" and similar, in English only) fails:

- on any card the diff triggered;
- on KU-14, when an added code comment admits a guess: "assuming", "not sure if", "untested", "hopefully", "should probably";
- on KU-16, when the diff adds something nobody asks for: `.DS_Store`, `*.orig`, `*.bak`, a `debugger` statement or `breakpoint()`, or a report by an agent about its own work such as `IMPLEMENTATION_SUMMARY.md`;
- on KU-15 always. If no test would fail, say so in a sentence.

The gate cannot know what the author assumed or what was asked for. No contradiction does not mean that "nothing" is right.

"Nothing" in other languages is read as a normal answer.

## Ways around it

The gate is a prompt for honest authors, not a lock against dishonest ones. Among the ways past it:

- an answer that names the right thing and says something false or empty about it;
- a change in a form the lists above miss;
- a file under a folder that is not read, such as `dist/` or `vendor/`;
- a pull request that removes the workflow. Make the check required, so that a missing check blocks the merge;
- a label or author on your own `skip` list.
