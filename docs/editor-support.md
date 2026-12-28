# Editor support

[한국어](ko/editor-support.md)

Every editor gives the same help with `.vl` and `.vsp` files, because all of it comes from one language server:

- completion for what can come next, with an explanation,
- mistakes while you type, with a fix where one is known,
- an explanation of the word under the cursor,
- formatting,
- templates in an empty file, and a first `.vsp` for a `.vl` that has none.

## Set up an editor

| Editor | Install | Instructions |
| --- | --- | --- |
| VS Code | the extension | [editors/vscode](../editors/vscode/README.md) |
| Neovim 0.11 or later | [the `viewspec` command](#the-viewspec-command) and the extension | [editors/neovim](../editors/neovim/README.md) |
| Zed | the `viewspec` command and the extension | [editors/zed](../editors/zed/README.md) |
| Any other editor with a language server client | the `viewspec` command | [Other editors](#other-editors) |

To see the wireframe next to any editor, run `viewspec preview <file>.vl`.

## The `viewspec` command

The command is part of `@viewspec/cli` and needs Node.js 22 or later:

```bash
npm install --global @viewspec/cli
```

To use the version in a clone of this repository instead, run `pnpm install` and `pnpm build`, and then `npm link` in `packages/cli`.

If an editor marks new syntax as a mistake, the command may be old: compare `viewspec --version` with the [latest release](https://github.com/viewspec/viewspec/releases/latest), and update with `npm install --global @viewspec/cli@latest`. A command that prints its usage instead of a version is old, too.

## Other editors

Install [the `viewspec` command](#the-viewspec-command) and register the server:

| Setting | Value |
| --- | --- |
| Command | `viewspec lsp` |
| Transport | standard input and output |
| Language ids | `viewlayout` for `.vl`, `viewspec` for `.vsp` |

For highlighting, use the TextMate grammars in `grammars/textmate` or the Tree-sitter grammars in `grammars/tree-sitter-viewlayout` and `grammars/tree-sitter-viewspec`, whichever the editor supports.

There is no plugin for WebStorm and the other JetBrains IDEs yet.

## Where each part lives

| Folder | Contents |
| --- | --- |
| `packages/language-server` | Everything the list at the top describes |
| `grammars/` | Highlighting: the TextMate grammars, and one Tree-sitter grammar per format |
| `editors/` | The connection between an editor and the two above |

A new word in the language is added to `@viewspec/core` and reaches every editor through the server. The editor folders repeat only three things, and tests fail when a copy differs: the TextMate grammars, the highlight queries, and the names of the lines that indent the next one.
