# tree-sitter-viewlayout

Tree-sitter grammar for ViewLayout (`.vl`), used by Neovim and Zed for highlighting.

The grammar knows the shape of a line, not the vocabulary: an unknown element or attribute still parses. `@viewspec/core` reports it. A new element therefore needs no change here.

`src/parser.c` is generated. After changing `grammar.js`, run this in the repository root and commit the result:

```bash
pnpm --filter tree-sitter-common generate
```

`queries/highlights.scm` is copied to `editors/neovim` and `editors/zed`, because each editor reads queries only from its own extension. A test fails when a copy differs.
