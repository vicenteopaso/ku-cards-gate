// KU-01. A name that appears in a dependency manifest and was not there before.
// A changed version is not a new dependency. Neither is a local package, nor one
// that only moved from one manifest to another.

import { isComment, unique } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").DetectContext} DetectContext */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {{ name: string, type: string, line: number }} Found a name on an added or removed line */
/** @typedef {(file: ChangedFile, ctx: DetectContext) => Found[]} Reader */

/** Used only where the section is not visible in the diff. */
const VERSION = /^(?:[\^~=<>!]*\s*v?\d+(?:\.|$|\s)|\*$|latest$|next$|npm:|git\+|github:|catalog:)/;
const LOCAL = /^(workspace|file|link|portal):/;

/**
 * Walk a file and report the names on its added and removed lines.
 *
 * @template State
 * @param {ChangedFile} file
 * @param {(header: string) => State} start gives the state at the top of the file and of each hunk
 * @param {(text: string, state: State) => string[]} read returns the names on one line
 */
const walk = (file, start, read) => {
  /** @type {Found[]} */
  const found = [];
  let state = start("");
  for (const line of file.lines) {
    if (line.type === "@") {
      state = start(line.text);
      continue;
    }
    if (isComment(line.text, file.ext)) continue;
    for (const name of read(line.text, state)) {
      if (line.type !== " ") found.push({ name, type: line.type, line: line.n });
    }
  }
  return found;
};

/** For files where a line says enough by itself. @param {(text: string) => string[]} read @returns {Reader} */
const eachLine = (read) => (file) => walk(file, () => null, read);

/** @type {Reader} */
const npm = (file) => {
  const wanted = /^(dev|peer|optional)?dependencies$/i;
  const NOT = new Set(["version", "node", "npm", "yarn", "pnpm", "bun", "vscode", "packageManager", "name", "main"]);
  const pairs = (/** @type {string} */ text) =>
    [...text.matchAll(/"([^"\s]+)"\s*:\s*"([^"]*)"/g)].map((m) => m.slice(1));
  /** @param {string} header @returns {{ section: string | null }} */
  const start = (header) => ({ section: /"(\w+)"\s*:\s*\{\s*$/.exec(header)?.[1] ?? null });
  return walk(file, start, (text, state) => {
    const opens = /^\s*"([^"]+)"\s*:\s*\{(.*)$/.exec(text);
    let entries = pairs(text);
    if (opens) {
      state.section = opens[1];
      entries = pairs(opens[2]);
    }
    const { section } = state;
    if (opens ? opens[2].includes("}") : /^\s*\}/.test(text)) state.section = "closed";
    return entries
      .filter(([, value]) => !LOCAL.test(value))
      .filter(([key, value]) => (section === null ? !NOT.has(key) && VERSION.test(value) : wanted.test(section)))
      .map(([key]) => key);
  });
};

/** @param {string} s */
const pyName = (s) => s.toLowerCase().replace(/[-_.]+/g, "-");

const requirements = eachLine((text) => {
  const fromGit =
    /[#&]egg=([\w.-]+)/.exec(text) ?? /^\s*(?:-e\s+)?git\+\S*\/([\w.-]+?)(?:\.git)?(?:@[^\s/]*)?\s*$/.exec(text);
  if (fromGit) return [pyName(fromGit[1])];
  const m = /^([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*(?:[<>=!~;@].*|\s#.*)?$/.exec(text.trimEnd());
  return m ? [pyName(m[1])] : [];
});

/** setup.py and setup.cfg: only names with a version, since any text may stand here. */
const setup = eachLine((text) =>
  [...text.matchAll(/(?:^\s*|["'])([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*(?:[<>=!~]=|[<>])\s*\d/g)]
    .map((m) => pyName(m[1]))
    .filter((n) => !/^(python-requires|version|python-version)$/.test(n)),
);

/** pyproject.toml, Pipfile and Cargo.toml: names depend on the [table] they stand in. */
/**
 * @param {RegExp} tables names of the tables that hold dependencies
 * @param {{ lists?: (table: string | null, list: string | null) => boolean, cargo?: boolean }} [options]
 *   lists says whether a list such as "dependencies = [" holds dependencies
 * @returns {Reader}
 */
const toml =
  (tables, { lists, cargo = false } = {}) =>
  (file) => {
    const table = (/** @type {string} */ text) => /^\s*\[+\s*([^\]]+?)\s*\]+/.exec(text)?.[1] ?? null;
    /** @param {string} header @returns {{ table: string | null, list: string | null }} */
    const start = (header) => ({ table: table(header), list: null });
    return walk(file, start, (text, state) => {
      const t = table(text);
      if (t && !/^\s*\[\s*["'{]/.test(text)) {
        state.table = t;
        state.list = null;
        const own = /^(?:.*\.)?(?:dev-|build-)?dependencies\.([\w-]+)$/.exec(t); // [dependencies.serde]
        return own && cargo ? [own[1]] : [];
      }
      const pair = /^\s*["']?([\w.-]+)["']?\s*=\s*(.+)$/.exec(text);
      if (pair && tables.test(state.table ?? "")) {
        if (pair[1] === "python" || /\bpath\s*=|workspace\s*=\s*true/.test(pair[2])) return [];
        return [cargo ? pair[1].replace(/\.version$/, "") : pyName(pair[1])].filter((n) => !n.endsWith(".workspace"));
      }
      if (
        pair &&
        state.table === null &&
        /^(["'][\^~=<>!]*\s*\d+(\.[\w*]+)*([,\s<>=][^"']*)?["']|\{\s*version\s*=)/.test(pair[2])
      ) {
        return /^(version|edition|rust-version|python|requires-python)$/.test(pair[1]) ? [] : [pyName(pair[1])];
      }
      if (!lists) return [];
      const opens = /^\s*([\w-]+)\s*=\s*\[(.*)$/.exec(text);
      if (opens) state.list = opens[1];
      const inList = lists(state.table, state.list);
      const items = [
        ...(opens ? opens[2] : text).matchAll(/["']([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*([<>=!~;@][^"']*)?["']/g),
      ];
      if (!opens && /^\s*\]/.test(text)) state.list = "closed";
      return items
        .filter((m) => inList || (state.list === null && state.table === null && /^[<>=!~]/.test(m[2] ?? "")))
        .map((m) => pyName(m[1]));
    });
  };

const pyproject = toml(/^tool\.poetry(\.group\.[\w-]+)?\.(dev-)?dependencies$/, {
  lists: (table, list) =>
    ((table === "project" || table === null) && list === "dependencies") ||
    /^(project\.optional-dependencies|dependency-groups)$/.test(table ?? "") ||
    (table === "build-system" && list === "requires"),
});
const pipfile = toml(/^(dev-)?packages$/);
const cargoToml = toml(/(^|\.)(dev-|build-)?dependencies$/, { cargo: true });

const goMod = eachLine((text) => {
  const m = /^\s*(?:require\s+)?([\w-]+(?:\.[\w-]+)+(?:\/[^\s]+)?)\s+v\d\S*\s*(\/\/.*)?$/.exec(text);
  return m && !/indirect/.test(m[2] ?? "") ? [m[1].replace(/\/v\d+$/, "")] : [];
});

const ruby = eachLine((text) => {
  const m = /(?:^\s*gem|\.add_(?:runtime_|development_)?dependency)[\s(]+["']([^"']+)["'](.*)$/.exec(text);
  return m && !/\bpath:|:path\s*=>/.test(m[2]) ? [m[1]] : [];
});

/** @type {Reader} */
const maven = (file) =>
  walk(
    file,
    () => ({ inside: false, group: "" }),
    (text, state) => {
      if (/<dependency>/.test(text)) Object.assign(state, { inside: true, group: "" });
      const group = /<groupId>\s*([^<]+?)\s*<\/groupId>/.exec(text)?.[1];
      if (group) state.group = group;
      const artifact = /<artifactId>\s*([^<]+?)\s*<\/artifactId>/.exec(text)?.[1];
      const own = state.inside && artifact && !state.group.includes("${");
      if (/<\/dependency>/.test(text)) state.inside = false;
      return own ? [state.group ? `${state.group}:${artifact}` : artifact] : [];
    },
  );

const gradle = eachLine((text) => {
  const dep =
    /\b(?:api|implementation|kapt|ksp|classpath|\w+(?:Api|Implementation|Only|Processor|Classpath))\b[\s(]+(?:(?:enforcedP|p)latform\s*\(\s*)?["']([\w.-]+:[\w.-]+)(?::[^"']*)?["']/.exec(
      text,
    ) ??
    /^\s*(?:compileOnly|runtimeOnly|annotationProcessor)\b[\s(]+["']([\w.-]+:[\w.-]+)(?::[^"']*)?["']/.exec(text) ??
    /^\s*id[\s(]+["']([\w.-]+)["']\)?\s+version\b/.exec(text);
  return dep ? [dep[1]] : [];
});

const versionCatalog = eachLine((text) => {
  const pair = /\bgroup\s*=\s*"([^"]+)"\s*,\s*name\s*=\s*"([^"]+)"/.exec(text);
  if (pair) return [`${pair[1]}:${pair[2]}`];
  const m = /\bmodule\s*=\s*"([^":]+:[^":]+)"|^\s*[\w-]+\s*=\s*"([\w.-]+:[\w.-]+):[^"]+"|\bid\s*=\s*"([\w.-]+)"/.exec(
    text,
  );
  return m ? [m[1] ?? m[2] ?? m[3]] : [];
});

const dotnet = eachLine((text) => {
  const m =
    /<(?:PackageReference|PackageVersion|GlobalPackageReference)\b[^>]*\bInclude\s*=\s*"([^"]+)"|<package\b[^>]*\bid\s*=\s*"([^"]+)"/.exec(
      text,
    );
  return m ? [m[1] ?? m[2]] : [];
});

/** An action from elsewhere runs in your CI, so it is a dependency too. GitHub's own are left out. @type {Reader} */
const actions = (file, ctx) => {
  const own = ["actions", "github", ctx.owner?.toLowerCase()];
  return walk(
    file,
    () => null,
    (text) => {
      const m = /^\s*(?:-\s*)?["']?uses["']?\s*:\s*["']?([\w.-]+)\/([\w.-]+)[^@\s]*@/.exec(text);
      return m && !own.includes(m[1].toLowerCase()) ? [`${m[1]}/${m[2]}`] : [];
    },
  );
};

/** @type {[kind: string, file: RegExp, reader: Reader][]} */
const READERS = [
  ["npm", /(^|\/)package\.json$/, npm],
  ["python", /(^|\/)(requirements[\w.-]*\.(txt|in)|requirements\/[^/]+\.(txt|in))$/, requirements],
  ["python", /(^|\/)pyproject\.toml$/, pyproject],
  ["python", /(^|\/)Pipfile$/, pipfile],
  ["python", /(^|\/)setup\.(py|cfg)$/, setup],
  ["go", /(^|\/)go\.mod$/, goMod],
  ["rust", /(^|\/)Cargo\.toml$/, cargoToml],
  ["ruby", /(^|\/)(Gemfile|[^/]+\.gemspec)$/, ruby],
  ["java", /(^|\/)pom\.xml$/, maven],
  ["java", /\.gradle(\.kts)?$/, gradle],
  ["java", /\.versions\.toml$/, versionCatalog],
  ["dotnet", /(\.(cs|fs|vb)proj|(^|\/)Directory\.(Packages|Build)\.props|(^|\/)packages\.config)$/, dotnet],
  ["actions", /(^|\/)(\.github\/workflows\/[^/]+|action)\.ya?ml$/, actions],
];

/** The full name, and the part people use in a sentence. @param {string} kind @param {string} name */
const termsFor = (kind, name) => {
  const last = name.slice(name.lastIndexOf(kind === "java" ? ":" : "/") + 1);
  const terms = [name, last, last.replaceAll("-", " ")]; // people write "date fns"
  if (kind === "python") terms.push(name.replaceAll("-", "_"), name.replaceAll("-", "."));
  if (kind === "go") terms.push(name.split("/").slice(-2).join("/"));
  return [...new Set(terms)].filter((t) => t.length > 1);
};

/** Packages of the owner of the repository are not maintained by someone else. @param {string} name @param {string | undefined} owner */
const isOwn = (name, owner) =>
  Boolean(owner) && [`@${owner}/`, `github.com/${owner}/`].some((p) => name.toLowerCase().startsWith(p.toLowerCase()));

/** Is this a file that names dependencies? @param {string} path */
export const isManifest = (path) =>
  !/(^|\/)(fixtures?|testdata|__fixtures__|node_modules|vendor|third_party|dist)\//.test(path) &&
  READERS.some(([, name]) => name.test(path));

/** @param {ChangedFile[]} files @param {DetectContext} ctx */
const readAll = (files, ctx) => {
  /** @type {(Found & { kind: string, path: string })[]} */
  const all = [];
  for (const file of files) {
    if (/(^|\/)(fixtures?|testdata|__fixtures__)\//.test(file.path)) continue;
    for (const [kind, name, reader] of READERS) {
      if (name.test(file.path)) all.push(...reader(file, ctx).map((d) => ({ ...d, kind, path: file.path })));
    }
  }
  return all;
};

/** @param {{ kind: string, name: string }} d */
const keyOf = (d) => `${d.kind} ${d.name.toLowerCase()}`;

/** What the given files already depend on, to leave it out of what a change adds. @param {ChangedFile[]} files */
export const declaredIn = (files) => readAll(files, {}).map(keyOf);

/** @type {Detector} */
export const dependency = (files, ctx = {}) => {
  const all = readAll(files, ctx);
  const known = new Set(ctx.knownDependencies);
  const gone = new Set(all.filter((d) => d.type === "-").map(keyOf));
  return unique(
    all
      .filter((d) => d.type === "+" && !isOwn(d.name, ctx.owner) && !gone.has(keyOf(d)) && !known.has(keyOf(d)))
      .map(({ kind, name, path, line }) => ({
        does: "adds",
        name,
        path,
        line,
        exact: true,
        terms: termsFor(kind, name),
      })),
  );
};
