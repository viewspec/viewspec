# ViewSpec for VS Code

Highlighting, completion, diagnostics, quick fixes, hover, and formatting for `.vl` and `.vsp` files. The language server is included, so nothing else has to be installed.

- **Start a file:** in an empty `.vl`, completion offers templates. In an empty `.vsp`, it offers a draft from the layout with the same name.
- **Create the `.vsp` of a layout:** open the `.vl`, press `Ctrl+.` (`Cmd+.` on a Mac), and choose **Create … from this layout**.
- **Fix a mistake:** press the same keys on the marked line.

To format on every save:

```json
{
  "[viewlayout]": { "editor.formatOnSave": true },
  "[viewspec]": { "editor.formatOnSave": true }
}
```

To see the wireframe of a layout next to the editor, install [the `viewspec` command](https://github.com/viewspec/viewspec#quick-start) and run `viewspec preview <file>.vl`.

New to ViewSpec? [See the examples](https://github.com/viewspec/viewspec#readme).

## Build it yourself

```bash
git clone https://github.com/viewspec/viewspec
cd viewspec
pnpm install
pnpm build
pnpm --filter viewspec-vscode run package
code --install-extension editors/vscode/viewspec-vscode-*.vsix
```
