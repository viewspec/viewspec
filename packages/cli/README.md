<img src="https://raw.githubusercontent.com/viewspec/viewspec/main/docs/images/logo.png" alt="" width="72">

# @viewspec/cli

Command-line tools for writing, checking, formatting, and previewing ViewLayout (`.vl`) and ViewSpec (`.vsp`) documents.

ViewSpec describes a screen in plain text, once, for every platform. [See the examples](https://github.com/viewspec/viewspec#readme).

Requires Node.js 22 or later.

```bash
npm install --global @viewspec/cli
viewspec init screens/login --template form
viewspec check "examples/**/*.vl" "examples/**/*.vsp"
viewspec format "examples/**/*.vl" --write
viewspec preview examples/login/login.vl
viewspec lsp
viewspec --version
```

`init` creates `<name>.vl` from a template (`blank`, `form`, `list`, or `dialog`) and a first `<name>.vsp` with its forms and interactions. When `<name>.vl` already exists, only the spec is written for it. It never overwrites a file.

`init <name>.<other>`, such as `init screens/orders.mobile`, adds another layout to a screen: it creates `orders.mobile.vl`, and `orders.vsp` only when there is none.

`check` reads a `.vsp` together with every layout of its file name: `orders.vl` and every `orders.<other>.vl` in the same folder. It prints each pair, such as `orders.vsp: orders.vl, orders.mobile.vl`, and each `.vl` that has no `.vsp`. Mistakes go to standard error.

`lsp` starts the language server for an editor. See [editor support](https://github.com/viewspec/viewspec/blob/main/docs/editor-support.md).

`preview` serves the wireframe on `127.0.0.1` and updates it on every save. It uses a free port unless `--port` is given.

Square brackets in a pattern match one of the characters inside them. For a folder such as `[id]`, write `[[]id]`:

```bash
viewspec check "app/[[]id]/**/*.vl"
```

`check` and `format` exit with code 1 when no files are given or when any argument matches no files. Files that do match are still processed.

`**` also reads folders that are links. This needs a recent Node.js: 24.21 does it, 24.15 skips them without a message. Name the linked folder in the pattern there.

This package formats ViewSpec DSL files separately from repository code formatters such as Oxfmt.
