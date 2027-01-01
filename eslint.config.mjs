// Lint rules, including the layer contract from sdd.yaml (standards.architecture.layers).

import js from "@eslint/js";
import security from "eslint-plugin-security";
import importSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";

/** One entry per layer: files in it may not import from these other layers (CONSTITUTION-04). */
const layer = (files, forbidden, message) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: forbidden, message: `${message} See docs/ARCHITECTURE.md.` }] },
    ],
  },
});

const node = {
  process: "readonly",
  console: "readonly",
  Buffer: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  fetch: "readonly",
  AbortSignal: "readonly",
  setTimeout: "readonly",
  performance: "readonly",
  structuredClone: "readonly",
  Response: "readonly",
  globalThis: "readonly",
};

export default tseslint.config(
  { ignores: ["node_modules/", "coverage/", "vendor/"] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: node },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { security, "simple-import-sort": importSort },
    rules: {
      eqeqeq: "error",
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-var": "error",
      "prefer-const": "error",
      "object-shorthand": "error",
      // The gate removes invisible characters, so it has to name them.
      "no-control-regex": "off",
      "no-misleading-character-class": "error",
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "security/detect-bidi-characters": "error",
      "security/detect-child-process": "error",
      "security/detect-eval-with-expression": "error",
      "security/detect-new-buffer": "error",
      "security/detect-pseudoRandomBytes": "error",
    },
  },

  // What runs in other people's workflows: typed rules, no console, no environment.
  {
    files: ["src/**/*.mjs"],
    extends: [tseslint.configs.base],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/switch-exhaustiveness-check": ["error", { considerDefaultExhaustiveForUnions: true }],
      "no-console": "error",
      "no-restricted-globals": [
        "error",
        {
          name: "process",
          message: "Only src/infra/runner.mjs and terminal.mjs read the environment (CONSTITUTION-05).",
        },
      ],
    },
  },
  { files: ["src/infra/runner.mjs", "src/infra/terminal.mjs"], rules: { "no-restricted-globals": "off" } },
  layer(
    ["src/domain/**"],
    ["**/ui/**", "**/app/**", "**/infra/**", "node:fs*", "node:http*", "node:net", "node:child_process"],
    "The domain is pure: no I/O and no other layer.",
  ),
  layer(
    ["src/ui/**"],
    ["**/app/**", "**/infra/**", "node:*"],
    "The comment is built from data: it may import the domain only.",
  ),
  layer(
    ["src/infra/**"],
    ["**/ui/**", "**/app/**", "node:child_process"],
    "Adapters know the domain, not the app or the comment.",
  ),
  layer(["src/infra/git.mjs"], ["**/ui/**", "**/app/**"], "The only module that starts a process (ADR-0013)."),
  layer(
    ["src/app/**", "src/main.mjs", "src/answer.mjs", "src/save.mjs", "src/cli.mjs"],
    ["node:*"],
    "I/O belongs in src/infra.",
  ),

  // Repository automation and tests start processes on purpose, with fixed commands.
  { files: ["scripts/**", "test/**"], rules: { "security/detect-child-process": "off" } },
);
