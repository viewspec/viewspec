import eslint from "@eslint/js";
import prettier from "eslint-config-prettier";
import oxlint from "eslint-plugin-oxlint";

export default [
  {
    ignores: [
      "**/dist/**",
      "node_modules/**",
      "coverage/**",
      "editors/zed/grammars/**",
      "**/*.vl",
      "**/*.vsp",
    ],
  },
  eslint.configs.recommended,
  {
    files: ["*.js", "*.mjs", "*.cjs", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
  },
  {
    files: ["grammars/tree-sitter-*/grammar.js"],
    languageOptions: {
      globals: Object.fromEntries(
        [
          "alias",
          "choice",
          "field",
          "grammar",
          "optional",
          "prec",
          "repeat",
          "repeat1",
          "seq",
          "token",
        ].map((name) => [name, "readonly"]),
      ),
    },
  },
  prettier,
  ...oxlint.configs["flat/recommended"],
];
