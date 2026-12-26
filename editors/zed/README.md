# ViewSpec for Zed

Highlighting, completion, diagnostics, quick fixes, hover, and formatting for `.vl` and `.vsp` files.

The extension is not in the Zed registry yet. To install it from this repository:

1. Install [the `viewspec` command](https://github.com/viewspec/viewspec/blob/main/docs/editor-support.md#the-viewspec-command), which contains the language server.
2. Install [Rust with rustup](https://rustup.rs), which Zed uses to build extensions.
3. In Zed, run **zed: install dev extension** and choose this folder.

Zed reads the Tree-sitter grammars from the commit named by `rev` in `extension.toml`. After changing a grammar, set `rev` to the commit that contains the change.
