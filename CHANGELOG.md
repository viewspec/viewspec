# Changelog

This project uses SemVer. See the [version policy](docs/release/release.md#version-format). npm has no `0.0.1` or `0.0.2`: they are published there as `2026.12.0` and `2026.12.1`, and `2026.12.2` is the same as `0.1.0`.

## Unreleased

- Add `label=hidden` to `Text`, for text that only assistive technology reads. It needs no `pin` inside an `Input` or `TextArea`, and a `show` line names it like any other text.
- Leave a `Text` with `label=hidden` out of the wireframe, with its space; as a cell of a `Row` it stays as an empty cell.

## 0.2.0

- **Breaking:** Pair a `.vsp` with its layouts by file name, and remove `uses`. `orders.vsp` belongs to `orders.vl` and every `orders.<name>.vl` in the same folder. To update a file, delete its `uses` line, which the editor's quick fix does, and give the layout the file name of the `.vsp`. A `.vsp` with no layout, with a second dot in its name, or with another `screen` name than a layout is an error.
- Add `in "area"` to `when` and `disable` lines, such as `when "Cancel" in "Delete order" is pressed`, for a text that stands in several places. The area is an `Overlay`, `Section`, `Tab`, `List`, or `Table`.
- **Breaking:** A `when` or `disable` line without `in` is an error when its text stands in two or more `Overlay`s of a layout that other lines with `in` do not cover. Write one line with `in` for each of them.
- Make the warning about buttons and links with no `when` line cover each place, so a button that only a line with `in` names elsewhere is reported.
- Complete `in` and its areas in the editor, and explain it on hover.
- Make `viewspec init` and the editor's draft write `in` for a button text that stands in two or more `Overlay`s.
- In `@viewspec/core`, export `areaElements` and `areaWord`, and let `listTexts` take an area.
- Make `viewspec check` print each pair, and each `.vl` that has no `.vsp`.
- Add `viewspec init <screen>.<name>`, such as `orders.mobile`, which adds another layout to a screen.
- **Breaking:** In `@viewspec/core`, `validatePair` takes the file name of the spec and all of its layouts, `draftViewSpec` takes only the layout, and `ParseResult.uses` is gone. `findLayouts` and `screenFileName` are new. `WhenParts` has `area`, which is no longer one of its `labels`.
- Set the homepage of the VS Code extension to <https://viewspec.github.io>.

## 0.1.2

- Add `viewspec --version`, which prints the version of the command.
- Make `viewspec lsp` report its version to the editor, so that the editor can show it; in Neovim, run `:checkhealth vim.lsp`.
- Make the Neovim plugin say once why highlighting is off and how to rebuild the parsers, instead of showing no colors without a word.
- Draw an `Overlay` with `width=anchor` as wide as the field in the wireframe when there is only one `Input`, `TextArea`, or `Select`. It could be drawn narrower than the field.
- Set the npm homepage of the public packages to <https://viewspec.github.io>.

## 0.1.1

- Add `when the screen opens`, `when the screen closes`, and `when <value> becomes true`, `false`, `empty`, or `not empty` to ViewSpec, for what starts without the user.
- Add `disable "Text" when <value> is true`, `false`, `empty`, or `not empty` to ViewSpec, for an element that is visible but cannot be used.

## 0.1.0

- Make `viewspec check` warn about an `action`, `resource`, or `state` value that nothing in the `.vsp` uses. Warnings do not fail `check`.
- Make `type text`, `select`, `checkbox`, `radio`, and `textarea` in ViewSpec an error, and no longer require `type`. Remove the line; the editor's quick fix does it. Check that the `.vl` control says the same kind.
- Make `type` on a ViewSpec field an error when its control in the `.vl` is not an `Input`. Remove the line; the editor's quick fix does it.
- Add `do` to ViewSpec, which starts a step written in free words.
- Make a step that starts with an unknown word an error. Fix a misspelled step word, or start a description with `do`; `viewspec check` suggests the fix.
- Make a `do` line that quotes a text missing from the layout an error instead of a warning. Spell the text as in the `.vl`, or remove the quotes.
- Make a `.vsp` `screen` name that differs from the one in its `.vl` an error. Use the `.vl` name; the editor's quick fix does it.
- Make `viewspec format` collapse several spaces inside a line to one. Quoted text stays, and a line with an unclosed quote is left as it is.

## 0.0.2

- Add a skill that teaches AI agents to write, change, and build from both formats.
- Make the `viewspec` command the first install step in the Neovim README. Without it, only highlighting works.

## 0.0.1

- Prepare open source governance, contribution, AI contribution, security, and release documents.
- Prepare npm package metadata for public packages.
- Expand practical examples for product, dashboard, settings, mobile onboarding, kanban, and error states.
- Fail `viewspec check` and `viewspec format` when an argument matches no files or no files are given.
- Add layout elements for controls, data, on-demand content, and loading states.
- Write interactions as sentences in ViewSpec: `when "Save" is pressed`, with `open`, `close`, `toggle`, `update`, and `run`.
- Replace `local` and TypeScript types in ViewSpec with `state` and words such as `list of text`.
- Add `show` to ViewSpec, which connects values, conditions, and repeated items to the layout.
- Accept a text for `List`.
- Add `pin`, `lines`, `follow`, `snap`, and `peek` to ViewLayout, heights for `Scroll`, and `width=anchor` for `Overlay`.
- Accept buttons, texts, and icons inside `Input` and `TextArea`.
- Add scrolling interactions to ViewSpec, such as `is scrolled to the end` and `comes into view`.
- Add ten examples of everyday patterns.
- Print warnings in `viewspec check`, such as for buttons without a described behavior. They do not fail the command.
- Reject `regex` patterns that programming languages read differently.
- Reject unknown elements, attributes, values, and nesting, and suggest the closest valid name.
- Compare `when` labels and `open`, `close`, and `toggle` targets with the paired layout.
- Leave documents with indentation errors unchanged when formatting.
- Add every shadcn/ui component and home page card as an example.
- Add `viewspec preview`, which shows the wireframe of a `.vl` file in a browser and updates it on save.
- Add `@viewspec/renderer-svg`.
- Add `viewspec lsp` and `@viewspec/language-server` with completion, diagnostics, quick fixes, hover, and formatting.
- Add `viewspec init`, which creates a layout from a template and a first spec for a layout.
- Add Tree-sitter grammars for both formats.
- Add extensions for VS Code, Neovim, and Zed that use the language server.
