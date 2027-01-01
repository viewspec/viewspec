# Contributing to ViewSpec

[한국어](docs/ko/community/contributing.md)

ViewSpec describes UI intent in plain text. Contributions are welcome when they keep its two languages, ViewLayout (`.vl`) and ViewSpec (`.vsp`), independent of any platform, framework, or UI library.

Write issues and pull requests in English or Korean. Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Find something to do

You can start on these without an issue:

- **Fix or translate documentation.** Correct what is wrong or hard to follow.
- **Add an example** of a screen that [examples/](examples) does not have yet.
- **Report a UI that you could not describe**, with the [issue forms](https://github.com/viewspec/viewspec/issues/new/choose). What the languages cannot express is a gap worth knowing about.

You can also take an issue labeled [good first issue](https://github.com/viewspec/viewspec/labels/good%20first%20issue) or [help wanted](https://github.com/viewspec/viewspec/labels/help%20wanted). Say in a comment that you are working on it.

Open an issue before you write code for a new element, attribute, or keyword, or add a dependency.

## Set up

You need Node.js 24 or later (or 22.13 or later in the 22 line), [pnpm](https://pnpm.io/installation) 11, and a C compiler, which the grammar tests use. [Fork the repository](https://github.com/viewspec/viewspec/fork), then:

```bash
git clone https://github.com/<your-name>/viewspec.git
cd viewspec
pnpm install
pnpm run check
```

`pnpm run check` runs what CI runs: formatting, lint, types, tests, and the examples. Without Neovim 0.11 or later, the Neovim tests are skipped; CI runs them.

## Find your way around

| Folder | What is there |
| --- | --- |
| `packages/core` | the parser, the checks, and the formatter; `src/language.ts` lists every element, attribute, and keyword |
| `packages/language-server` | completion, hover, diagnostics, and fixes for editors |
| `packages/renderer-svg` | wireframes |
| `packages/cli` | the `viewspec` command |
| `grammars/` | syntax highlighting with TextMate and Tree-sitter |
| `editors/` | the VS Code, Zed, and Neovim extensions; language rules do not go here |
| `docs/`, `docs/ko/` | specifications and guides in English and Korean |
| `examples/` | `.vl` and `.vsp` files that the tests check |
| `skills/viewspec/` | what a coding agent reads to write these files |
| [`DECISIONS.md`](DECISIONS.md) | why things are the way they are |

## Make your change

Start a branch in your fork:

```bash
git switch -c fix/table-caption
```

### Documentation

- Change the English file and its Korean one in `docs/ko/` together. If you can write only one of the two, say so in the pull request.
- `skills/viewspec/references/` holds a copy of the two specifications. When you change `docs/viewlayout-spec.md` or `docs/viewspec-spec.md`, make the same change there.
- The README wireframes are drawn from its `vl` blocks. After changing a block, draw them again:

  ```bash
  pnpm build
  pnpm exec vitest run packages/renderer-svg/src/readme.test.ts --update
  ```

- Tests read the tables in the specifications and the relative links in Markdown, so run `pnpm run test` for documentation too.

### Examples

1. Add a folder under `examples/` with a `.vl` file and its `.vsp`. `examples/patterns` and `examples/shadcn` are fixed sets with their own lists.
2. Look at the wireframe:

   ```bash
   pnpm build
   node packages/cli/dist/index.js preview examples/<name>/<name>.vl
   ```

3. Format and check:

   ```bash
   pnpm run format:dsl
   pnpm run check:dsl
   ```

### The languages

After an issue has settled the change, a new word needs:

1. `packages/core/src/language.ts` and the parser, with tests
2. the specifications in `docs/` and `docs/ko/`, and the copy in `skills/`
3. highlighting in `grammars/textmate` and `grammars/tree-sitter-*`; after changing a `grammar.js`, run `pnpm --dir grammars/tree-sitter-common run generate`. Then copy the changed files to the editors: `editors/vscode/syntaxes`, `editors/neovim/queries`, and `editors/zed/languages`. A word with lines indented under it also goes in the indentation rules: `editors/vscode/language-configuration.json`, `editors/neovim/ftplugin/*.lua`, and `editors/zed/languages/*/config.toml`
4. an example
5. a decision record in [DECISIONS.md](DECISIONS.md)

Tests fail when the language, the specifications, and the grammars do not agree.

### Code and editors

Put tests next to the code, in `*.test.ts`. To run the tests of one package:

```bash
pnpm build
pnpm exec vitest run packages/core
```

A package reads the built files of the others, so build again after you change one. `pnpm run test` builds and runs every test.

For the editors, see [building the VS Code extension](editors/vscode/README.md#build-it-yourself), [installing the Zed extension](editors/zed/README.md), and the Neovim tests:

```bash
pnpm exec vitest run editors/neovim
```

## Open a pull request

```bash
pnpm run format:code
pnpm run check
git add --all
git commit -m "fix(core): keep the caption of a table"
git push -u origin fix/table-caption
```

Open the pull request against `main` and fill in the template.

- One purpose per pull request. Do not mix formatting or refactoring with a change in behavior.
- Write commit subjects as [Conventional Commits](https://www.conventionalcommits.org/), such as `fix(core): report a duplicate field`.
- A change in behavior needs tests. A lasting technical decision needs a record in [DECISIONS.md](DECISIONS.md).

## What happens next

1. CI runs `pnpm run check`. On a pull request from an outside contributor, each run waits until a maintainer approves it.
2. A maintainer reviews the pull request and may ask for changes. Push more commits to the same branch; you do not need to force-push.
3. A maintainer merges it, and it goes into a later release.

[Governance](docs/community/governance.md) explains who decides, and [releases](docs/release/release.md) how versions are numbered.

## AI-assisted contributions

They are allowed under the [AI contribution policy](docs/community/ai-contribution-policy.md). In short:

- say in the pull request what AI helped with,
- review and understand every change,
- do not submit generated bulk rewrites, or anything copied from a source you cannot license.

Maintainers may close contributions that do not follow the policy.

## Get help

See [support](docs/community/support.md) for where to ask a question, share an idea, or report a bug. Do not report a vulnerability in an issue or in Discussions: follow the [security policy](docs/community/security.md).

## License

You agree that your contribution is released under the [MIT License](LICENSE).
