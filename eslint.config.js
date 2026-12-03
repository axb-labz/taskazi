import { readFileSync } from "node:fs";
import { relative } from "node:path";
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import svelte from "eslint-plugin-svelte";

const baseline = JSON.parse(readFileSync(new URL("./.comment-baseline.json", import.meta.url), "utf8")).comments;
const baselineCounts = new Map();
for (const entry of baseline) {
  const key = `${entry.file}\0${entry.text}`;
  baselineCounts.set(key, (baselineCounts.get(key) ?? 0) + 1);
}

const noUnapprovedComments = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      comment: "Unapproved source comments are not allowed; document durable rationale instead.",
    },
  },
  create(context) {
    const allowed = new Map(baselineCounts);
    return {
      Program() {
        const file = relative(process.cwd(), context.getFilename()).replaceAll("\\", "/");
        for (const comment of context.sourceCode.getAllComments()) {
          const key = `${file}\0${comment.value.trim()}`;
          const remaining = allowed.get(key) ?? 0;
          if (remaining === 0) context.report({ loc: comment.loc, messageId: "comment" });
          else allowed.set(key, remaining - 1);
        }
      },
    };
  },
};

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**", "coverage/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs["flat/recommended"],
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    plugins: { policy: { rules: { "no-unapproved-comments": noUnapprovedComments } } },
    rules: {
      "svelte/no-unused-svelte-ignore": "off",
      "policy/no-unapproved-comments": "error",
    },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: { "no-unused-vars": "off", "@typescript-eslint/no-unused-vars": "off" },
  },
);
