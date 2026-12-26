# tree-sitter-viewspec

Tree-sitter grammar for ViewSpec (`.vsp`), used by Neovim and Zed for highlighting.

The grammar knows which line can contain which, but not the names of rules, field types, interactions, and outcomes: an unknown one still parses, and `@viewspec/core` reports it. A new keyword anywhere else needs a change here; a test fails until it is highlighted.

`src/parser.c` is generated. After changing `grammar.js`, run this in the repository root and commit the result:

```bash
pnpm --filter tree-sitter-common generate
```

`queries/highlights.scm` is copied to `editors/neovim` and `editors/zed`, because each editor reads queries only from its own extension. A test fails when a copy differs.
