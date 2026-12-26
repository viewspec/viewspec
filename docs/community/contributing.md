# Contributing to ViewSpec

[한국어](../ko/community/contributing.md)

ViewSpec is a free and open source UI documentation language. Contributions are welcome when they preserve the project's core goal: describe UI intent without turning the language into a framework or programming runtime.

Everyone who takes part follows the [code of conduct](../../.github/CODE_OF_CONDUCT.md).

## Ways to help

- Report a mistake, or a UI that you could not describe, with the [issue forms](https://github.com/viewspec/viewspec/issues/new/choose). A UI that the languages cannot express is a gap worth reporting.
- Pick an issue labeled [good first issue](https://github.com/viewspec/viewspec/labels/good%20first%20issue) or [help wanted](https://github.com/viewspec/viewspec/labels/help%20wanted), and say in a comment that you are working on it.
- Correct or translate the documentation. English documents have a Korean version under `docs/ko/`; when you can write only one of them, say so in the pull request.

## Before you start

- Read [README.md](../../README.md), [DECISIONS.md](../../DECISIONS.md), and the relevant files in `docs/`.
- For language changes, open an issue first. Syntax changes need a decision record.
- For implementation changes, keep package boundaries intact:
  - `packages/core`: parsing and formatting
  - `packages/cli`: command-line tools
  - `packages/renderer-*`: derived preview output
  - `grammars/*`: syntax highlighting
  - `editors/*`: editor extensions, without language rules of their own

## Development

You need Node.js 22 or later and pnpm 11. [Fork the repository](https://github.com/viewspec/viewspec/fork), then:

```bash
git clone https://github.com/<your-name>/viewspec.git
cd viewspec
pnpm install
pnpm run check
```

`check` runs everything that CI runs. The Neovim tests are skipped when Neovim 0.11 or later is not installed; CI runs them.

Run focused commands while working:

```bash
pnpm run format:code
pnpm run test
pnpm run check:dsl
```

### Changing the languages

`packages/core/src/language.ts` defines every element, attribute, and keyword. A new word also needs:

- the specification in `docs/` and `docs/ko/`,
- the highlighting in `grammars/textmate` and `grammars/tree-sitter-*`; run `pnpm --dir grammars/tree-sitter-common run generate` after changing a `grammar.js`,
- an example and a decision record.

Tests fail when these do not agree.

## Pull requests

1. Create a branch, such as `fix/table-caption`.
2. Keep one purpose per pull request, and do not mix formatting or refactoring with a change in behavior.
3. Write commit subjects as [Conventional Commits](https://www.conventionalcommits.org/), such as `fix(core): report a duplicate field`.
4. Fill in the pull request template. CI must pass before a merge.

Every pull request should include:

- a clear description of the user-facing or maintainer-facing change,
- tests for parser, formatter, CLI, syntax, or renderer behavior when applicable,
- updated examples when language behavior changes,
- an ADR entry in [DECISIONS.md](../../DECISIONS.md) for durable technical decisions.

A maintainer reviews every pull request. [Governance](governance.md) explains who decides.

## License

By contributing, you agree that your contribution is released under the [MIT License](../../LICENSE) of this project.

## AI-assisted contributions

AI-assisted contributions are allowed only under the rules in [ai-contribution-policy.md](ai-contribution-policy.md).

In short:

- disclose meaningful AI assistance in the pull request,
- review and understand every submitted change,
- do not submit generated bulk rewrites,
- do not submit code, text, or examples copied from sources you cannot license.

Maintainers may close AI-generated contributions that are not reviewable, not disclosed, or not aligned with project goals.
