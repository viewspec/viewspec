# Contributing to ViewSpec

[한국어](../ko/community/contributing.md)

ViewSpec is a free and open source UI documentation language. Contributions are welcome when they preserve the project's core goal: describe UI intent without turning the language into a framework or programming runtime.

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

```bash
pnpm install
pnpm run check
```

Run focused commands while working:

```bash
pnpm run format:code
pnpm run test
pnpm run check:dsl
```

## Pull requests

Every pull request should include:

- a clear description of the user-facing or maintainer-facing change,
- tests for parser, formatter, CLI, syntax, or renderer behavior when applicable,
- updated examples when language behavior changes,
- an ADR entry in [DECISIONS.md](../../DECISIONS.md) for durable technical decisions.

## AI-assisted contributions

AI-assisted contributions are allowed only under the rules in [ai-contribution-policy.md](ai-contribution-policy.md).

In short:

- disclose meaningful AI assistance in the pull request,
- review and understand every submitted change,
- do not submit generated bulk rewrites,
- do not submit code, text, or examples copied from sources you cannot license.

Maintainers may close AI-generated contributions that are not reviewable, not disclosed, or not aligned with project goals.
