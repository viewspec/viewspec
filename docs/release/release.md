# Release and Publishing

[한국어](../ko/release/release.md)

ViewSpec uses CalVer for public package versions.

## Version format

Use:

```text
YYYY.M.PATCH
```

Examples:

- `2026.7.0`
- `2026.7.1`
- `2026.8.0`

`PATCH` starts at `0` for the first release in a month and increments for additional releases in the same month.

## Package manager

Use pnpm:

```bash
pnpm install
pnpm run check
```

## Before the first release

- The project owns the GitHub organization `viewspec` and the npm organization `viewspec`. Install instructions run code from both.
- The repository is public. npm provenance needs that.
- The repository `viewspec/viewspec.nvim` exists and has at least one commit.
- The secret `NEOVIM_DEPLOY_KEY` of this repository is set. It is the private half of a deploy key with write access to `viewspec.nvim`.
- Both `rev` values in `editors/zed/extension.toml` name a commit of this repository. A repository that starts with a new history needs a second commit that sets them to the first one.
- The publisher `viewspec` exists on the [Visual Studio Marketplace](https://marketplace.visualstudio.com/manage) and on [Open VSX](https://open-vsx.org).

## npm access

The **Publish** workflow has no npm token. npm trusts the workflow itself, through [trusted publishing](https://docs.npmjs.com/trusted-publishers). Each package needs this once. Log in with `npm login`, and use npm 11.15.0 or later:

```bash
for name in cli core language-server renderer-svg syntax-textmate; do
  npm trust github "@viewspec/$name" --file publish.yml --repo viewspec/viewspec --allow-publish --yes
  sleep 2
done
```

Do this on the day of a release. npm drops the setting when no publish succeeds within 2 days. `npm trust list @viewspec/cli` shows it.

A new package must exist on npm before it can trust the workflow, so publish its first version by hand.

## Release

1. Set the new version everywhere the old one is written, except in documents: `git grep -F "<old version>"` lists the files. `pnpm-lock.yaml` is not one of them. Then run `pnpm --filter tree-sitter-common generate`, because the parsers contain the version.
2. Move the entries of [CHANGELOG.md](../../CHANGELOG.md) under the new version.
3. Run `pnpm run check` and `pnpm -r publish --dry-run --access public --no-git-checks`, and merge to `main`.
4. If a grammar changed, set both `rev` values in `editors/zed/extension.toml` to a commit on `main` that contains the change. Zed downloads the Tree-sitter grammars from that commit.
5. Start the **Publish** workflow on `main`. It publishes the npm packages, creates the tag and the GitHub release with the entries of `CHANGELOG.md`, and copies the Neovim extension to `viewspec.nvim`. It can be started again after a failure, because it skips what is already published.

Packages with `"private": true` are not published.

## Editor extensions

**VS Code.** Create the package, install it once to try it, and publish the same file to both marketplaces. Each command asks for its token when it needs one.

```bash
pnpm --filter viewspec-vscode run package
cd editors/vscode
pnpm dlx @vscode/vsce@4.1.1 publish --packagePath viewspec-vscode-<version>.vsix
pnpm dlx ovsx publish viewspec-vscode-<version>.vsix
```

**Neovim.** The workflow does it. `editors/neovim/assemble.sh <folder>` creates the same files locally.

**Zed.** Open a pull request in [zed-industries/extensions](https://github.com/zed-industries/extensions) that adds or updates `viewspec`, with `path = "editors/zed"`. It needs the same version as `extension.toml`. Follow the [publishing guide](https://zed.dev/docs/extensions/developing-extensions). Zed reviews it.
