# What the gate detects

The gate reads added and removed lines and compares them with simple patterns. It does not run or parse the code. Where a rule had to choose, it prefers a missed case to a false alarm: people stop reading a check that is often wrong.

- [Which files are read](#which-files-are-read)
- [The cards the diff triggers](#the-cards-the-diff-triggers)
- [When an answer names the right thing](#when-an-answer-names-the-right-thing)
- [When "nothing" is contradicted](#when-nothing-is-contradicted)
- [When an answer calls for action](#when-an-answer-calls-for-action)
- [The question for the reviewer](#the-question-for-the-reviewer)
- [Ways around it](#ways-around-it)
- [How it was tried](#how-it-was-tried)

## Which files are read

Every changed file, except:

- lock files, `node_modules/`, `vendor/`, `third_party/`, `dist/`, `.yarn/`, minified files, source maps and snapshots. KU-13 looks at the names of new ones, not at what is in them;
- whatever you list under `ignore`.

Lines longer than 2,000 characters are read up to that point. Files with tests are read only for KU-04 and for new dependencies. Documentation and examples (`docs/`, `examples/`, `*.md`) trigger only KU-01 and KU-04.

**Large diffs.** GitHub leaves out the patch of a very large file. The gate then reads the file as it was where the change began and as it is now, and compares the lines, up to 5 MB. If any file cannot be read, or the pull request changes more than 3,000 files (GitHub lists no more), the result is "Not checked", and in `block` mode the check fails.

## The cards the diff triggers

### KU-01 New dependency

**Detected:** a new name in `package.json` (all dependency sections), `requirements*.txt` and `requirements/*.txt`, `pyproject.toml` (standard and Poetry), `Pipfile`, `setup.py` and `setup.cfg` (names with a version), `go.mod`, `Cargo.toml`, `Gemfile`, `*.gemspec`, `pom.xml`, `*.gradle` and `*.gradle.kts`, version catalogs (`*.versions.toml`), .NET project files, `Directory.Packages.props`, `packages.config`. Also a new action in a workflow, unless it is from `actions`, `github` or the owner of the repository.

**Not a new dependency:** another version of the same package, a local package (`workspace:`, `file:`, `path`), a package of the owner of the repository (`@owner/…`, `github.com/owner/…`), an indirect Go module, a package that only moved from one manifest to another.

**Missed:** container images, scripts from a CDN, tools installed in a shell script or with `npx`, Maven plugins, `requires` in `setup.py` without a version, other ecosystems such as PHP, Swift and Elixir.

A package that another manifest on the base branch already has is not new either. The gate reads up to 60 manifests there to see it.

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

**Missed:** an early `return`, a weaker assertion in place of a strict one, one assertion of several that goes away, updated snapshots, a test excluded in the settings of the test runner. A lower coverage limit is for KU-08.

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

### KU-07 Interface change

**Detected:** a line that goes away or changes in an OpenAPI, Swagger or AsyncAPI description, a `.proto` file, a GraphQL schema or a JSON Schema; and in `package.json` a changed `main`, `module`, `types`, `bin` or `exports`.

**Not a change for callers:** what is only added, descriptions, examples and versions, a mark that something is deprecated, a GraphQL argument that becomes optional, a union with one more member.

**Missed:** **interfaces that are only in code**: routes, function signatures, message formats, the output of a command. Also APIs described in a file whose name and visible lines do not say what it is.

**False alarms to expect:** a file that was only formatted or sorted anew, or an API nobody uses yet.

### KU-08 Pipeline change

**Detected:** a step, trigger or `needs` that goes away or changes in GitHub Actions, GitLab, CircleCI, Azure, Bitbucket, Travis, Buildkite or a Jenkinsfile; a condition, a path filter or `allow_failure` on a step that was there; removed lines in Git hooks and pre-commit settings; `USER`, `HEALTHCHECK` and test steps that leave a Dockerfile; a removed script such as `lint` or `typecheck` in `package.json`; a lower coverage threshold, a lint rule turned `off`, `strict: false`.

**Not weaker:** new steps, new versions of actions and hooks, the same command with one more option, a `needs` that waits for more jobs or is only written in another way, workflows that only look after issues and labels. What KU-04 or KU-05 already asks about is not asked again.

**Missed:** checks that are set outside the repository, such as branch rules; a script that keeps its name and does less; an inline `eslint-disable`.

**False alarms to expect:** checks that move to another file, or a command that is replaced by an equal one.

### KU-09 Deleted code

**Detected:** a deleted source file, and a removed name that other code can use: `export` in JavaScript and TypeScript, capital letters in Go, `pub` in Rust, `public` types in Java, Kotlin and C#, names in Python's `__all__`.

**Not deleted:** a file or name that turns up elsewhere in the diff, a rename (as many new names as lost ones in the file), private names, tests.

**Missed:** methods in Java, Kotlin and C#, Python functions outside `__all__`, Ruby and PHP methods, deleted assets, routes, features that go away without a name going away.

**False alarms to expect:** a name that was exported and used only in its own file.

### KU-10 Swallowed error

**Detected:** a new `catch`, `except`, `rescue` or `if err != nil` that does nothing or only writes a log line; `.catch(() => {})`; `_ = f()` in Go; `let _ = f()` in Rust; `|| true` and `set +e` in scripts, Dockerfiles and workflows.

**Not swallowed:** errors that are thrown again, returned, shown or counted; cleaning up (`close`, `cancel`, `rm -f`); in Python a plain `pass` for an expected case such as `KeyError` or `ImportError`; `const x = await f().catch(() => null)`, because the next lines can look at `x`; a block that was only moved.

**Missed:** a `catch` that returns a default, an error handled in another function that ignores it, blocks longer than the diff shows.

**False alarms to expect:** an error that really does not matter. Saying so is a good answer.

### KU-11 New limit or timeout

**Detected:** a number set for a timeout, retries, a batch, page, chunk or pool size, connections, concurrency, workers, a rate limit, replicas, or memory (in YAML and Terraform), as a setting or in a call such as `AbortSignal.timeout(5000)`.

**Not a limit:** timers of the interface such as a debounce or a toast, page sizes in a component, lengths of fields, settings of test runners, linters and workflows, a line that was only moved.

**Missed:** limits with other names, numbers without a name, values that come from a variable or are calculated.

**False alarms to expect:** small tools and scripts that never see load.

### KU-12 Feature flag

**Detected:** a key that is new to the diff in calls to LaunchDarkly, OpenFeature, Unleash, GrowthBook, PostHog, Statsig, Split, Flipper, django-waffle and .NET FeatureManagement; names such as `FEATURE_NEW_CHECKOUT` and `featureFlags.newCheckout`; new entries in a file called `feature-flags` or `flags`.

**Missed:** flags of a home-made system with other names, plain settings such as `ENABLE_CACHE`, flags that are removed or change their default.

**False alarms to expect:** a flag that the repository already uses in a file the diff does not touch.

### KU-13 Borrowed code

**Detected:** new files under `vendor/` or `third_party/`, new minified files, a new file whose header has a copyright line with a sign or a year and another name, and comments such as "copied from" or "adapted from" with an address, or with a link to Stack Overflow or a gist.

**Not borrowed:** folders that a package manager keeps (Go's `vendor/modules.txt`, Composer, Bundler), headers with the name of the repository's owner or of somebody in its licence file on the base branch.

**Missed:** **code that was copied without saying so**, also by a model. No tool that reads one diff can see that. The question is still worth asking in a review.

**False alarms to expect:** a header with the name of a team or a former company.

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
| KU-07 | a field, type or path that changed, or the file |
| KU-08 | a word from the step or setting, a job that left `needs`, or the file |
| KU-09 | the name, or the file |
| KU-10 | the function whose failure is dropped, or the file |
| KU-11 | the setting, also as separate words ("page size"), or the file |
| KU-12 | the flag, or the file |
| KU-13 | the folder, the holder of the copyright, the host or a part of the address, or the file |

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

## When an answer calls for action

The gate looks for these words in an answer that counts, or that only misses a name from the diff ([SPEC-0011](./specs/0011-follow-up-on-an-answer/spec.md)). They mean that something was not tried, is missing or is left to do.

| Words | For example |
| --- | --- |
| A negation with a verb such as test, try, check, measure, run, look, verify, cover, compare, know or decide | "I did not test it", "was never measured", "I am not entirely sure" |
| "Nobody", "nothing", "none" or "no test" with a verb such as notice, check, cover, run or delete | "Nobody would notice", "No test covers it" |
| "yet" | "The button does nothing yet" |
| "should", "must", "has to", "needs to", "ought to", "I will", "I would" | "Somebody has to turn it off" |
| "from memory", "only half finished", "is missing", "does nothing", "still fails", "still open" | "Two translations are missing" |

Words inside code do not count. Three places are shown for one answer.

**Dealt with:** an issue in the answer (`#58`, `acme/shop#58`, `GH-58`, or a link to an issue on GitHub, GitLab, Jira or Linear), or a line `Follow-up:` that says in more than one word what was done or why nothing is. The number of the pull request itself is no issue. `Follow-up: open` is never dealt with, unless it names an issue. The gate does not look whether the issue exists.

**Missed:** everything said in other words, and every language but English. In a trial with 91 answers from this repository and from the deck, 53 of them called for action. The words found 44 of these, and pointed to 8 others for nothing. Expect worse on your answers, because the list was written after reading those ([ADR-0015](./adr/0015-follow-up-when-an-answer-calls-for-it.md)).

**False alarms:** "The file has to end in a newline", "No test looks at the colour, and none needs to". One line settles it: `Follow-up: none, because …`.

## Who wrote an answer

The gate looks at two things, in this order ([SPEC-0012](./specs/0012-who-answers/spec.md)):

| What it sees | Counts as |
| --- | --- |
| The comment is by a bot account, or was posted by an app | an agent, whatever the text says |
| `Answered-by: human` or `a person` below the answer, or at the end of the comment | a person |
| `Answered-by:` with any other name | an agent with that name |
| A line that starts with 🤖, as some tools add | an agent |
| None of these | nobody knows. That matters only where the settings ask for one of them |

**Missed:** an agent that works with the account of a person and does not sign, or signs as a person. Most agents have such an account today. No check can see this, because GitHub shows accounts and not who is typing. What helps is an account for the agent, such as a GitHub App.

**False alarm:** an automation that posts what a person has typed elsewhere. It counts as an agent.

## The question for the reviewer

Each comment suggests one card from KU-27 to KU-39. These rules look for one that suits the change:

| The change | Suggested |
| --- | --- |
| has more than 30 files or 800 changed lines | KU-37, could a part be its own pull request? |
| touches components, HTML or styles | KU-36, can someone use this without a mouse, or without seeing it? |
| touches components | KU-35, what does it look like when it is empty, slow or broken? |
| touches code and no test | KU-38, what do the tests not cover? |

When several fit, the number of the pull request picks one of them. When none fits, it picks one of the nine without a rule here: the four above ask about a situation that the change is not in. The same pull request gets the same question as long as its files stay the same.

## Ways around it

The gate is a prompt for honest authors, not a lock against dishonest ones. Among the ways past it:

- an answer that names the right thing and says something false or empty about it;
- a change in a form the lists above miss;
- a file under a folder that is not read, such as `dist/` or `vendor/`. KU-13 asks where new vendored files come from, and nobody checks what is in them;
- an agent that signs as a person, where a person has to answer;
- a pull request that removes the workflow. Make the check required, so that a missing check blocks the merge;
- a label or author on your own `skip` list;
- an answer that calls for action in words that the list does not have, or a `Follow-up:` with a poor reason. The comment shows both to the reviewer.

## How it was tried

The detectors ran on 662 recent commits of seven open source projects: hono, httpx, gin, documenso, saleor, jellyfin and mastodon. Merges and commits by bots were left out. In 84 of them (13 %) at least one card would have been asked: one card in 65, two in 10, and three or more in 9.

| Card | Commits | | Card | Commits |
| --- | --- | --- | --- | --- |
| KU-01 | 6 | | KU-08 | 4 |
| KU-02 | 31 | | KU-09 | 24 |
| KU-03 | 2 | | KU-10 | 7 |
| KU-04 | 20 | | KU-11 | 11 |
| KU-05 | 1 | | KU-12 | 0 |
| KU-06 | 10 | | KU-13 | 0 |
| KU-07 | 2 | | | |

Read this with care:

- The rules were corrected on these same commits, so new projects will show more false alarms.
- A pull request is often larger than a commit and gets more questions.
- Nobody counted what was missed.
- KU-12 and KU-13 found nothing here. They have only been tried on made-up diffs.
