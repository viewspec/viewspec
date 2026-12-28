# Release and Publishing

[한국어](../ko/release/release.md)

ViewSpec uses [SemVer](https://semver.org) for its npm packages, its tags, and its Neovim and Zed extensions. They share one version. The VS Code extension has its own version.

## Version format

While the version starts with `0`, the language can still change:

| Change | Raise | Example |
| --- | --- | --- |
| Something that worked stops working | the second number | `0.1.0` to `0.2.0` |
| Anything else: a new word, a new warning, a fix | the third number | `0.1.0` to `0.1.1` |

Something stops working when:

- `viewspec check` reports an error in a file that had none, unless the file was already against the documented grammar,
- a word, a command, an option, or an export is removed or gets another meaning.

`^0.1.0` accepts `0.1.1` but not `0.2.0`, so a project never gets such a change without asking for it. Start the entry in `CHANGELOG.md` with **Breaking:** and say what to do.

Version `1.0.0` comes when the project promises to keep files working until `2.0.0`.

**VS Code.** The extension uses `YYYY.M.PATCH`, such as `2027.1.0`. It was published as `2026.12.2`, and VS Code updates only to a higher version, so nobody who installed it would get `0.x`. `PATCH` starts at `0` each month.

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
- The Visual Studio Marketplace has a trusted publishing policy for the workflow. Open the [publisher management page](https://marketplace.visualstudio.com/manage), open the publisher `viewspec`, select **Trusted Publishing**, then **Create**. Set **Policy name** to any descriptive name, **Repository owner** to `viewspec`, **Repository** to `viewspec`, and **Workflow** to `publish.yml`. Leave **Environment** empty, then select **Create**.
- The secret `OVSX_PAT` of this repository is set. It is an [Open VSX access token](https://open-vsx.org/user-settings/tokens) of an account that may publish to the `viewspec` namespace.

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

1. Set the new version everywhere the old one is written, except in documents: `git grep -F "<old version>"` lists the files. `pnpm-lock.yaml` is not one of them. In `editors/zed/Cargo.lock`, change only the entry `zed_viewspec`, because another package can have the same version. Then run `pnpm --filter tree-sitter-common generate`, because the parsers contain the version. If `editors/vscode`, `packages/language-server`, or `packages/core` changed since the last release of the VS Code extension, also raise the version in `editors/vscode/package.json`. The extension contains all three. The stores skip a version they already have.
2. Move the entries of [CHANGELOG.md](../../CHANGELOG.md) under the new version.
3. Run `pnpm run check` and `pnpm -r publish --dry-run --access public --no-git-checks`, and merge to `main`.
4. If a grammar changed, set both `rev` values in `editors/zed/extension.toml` to a commit on `main` that contains the change. Zed downloads the Tree-sitter grammars from that commit.
5. Start the **Publish** workflow on `main`. It publishes the npm packages, creates the tag and the GitHub release with the entries of `CHANGELOG.md`, copies the Neovim extension to `viewspec.nvim`, and publishes the VS Code extension to the Visual Studio Marketplace and Open VSX. It can be started again after a failure, because it skips what is already published.
6. Set `@viewspec/core` and `@viewspec/renderer-svg` in [viewspec.github.io](https://github.com/viewspec/viewspec.github.io) to the new version. The website shows that version. There is no need to wait: pnpm rejects packages younger than 24 hours, but the website's `pnpm-workspace.yaml` excludes `@viewspec/*` from that limit with `minimumReleaseAgeExclude`.

Packages with `"private": true` are not published.

## Editor extensions

**VS Code.** The workflow does it. It builds the `.vsix` once, keeps it as the run's artifact `vsix`, and publishes that file to both stores. The two store jobs do not depend on each other, and the npm packages, the release, and the Neovim copy do not depend on them. A failed job can be run again, because a published version is skipped. If Open VSX says the version is already published but not active, the upload succeeded; wait until Open VSX activates it. If it stays inactive, contact Open VSX support.

To publish by hand, download the artifact, or create the file in `editors/vscode`:

```bash
pnpm --filter viewspec-vscode run package
```

Install it once to try it. For the Visual Studio Marketplace, upload the file on the [publisher management page](https://marketplace.visualstudio.com/manage). For Open VSX, run this command, which asks for the token:

```bash
pnpm dlx ovsx@1.5.0 publish <path to the .vsix>
```

**Neovim.** The workflow does it. `editors/neovim/assemble.sh <folder>` creates the same files locally.

**Zed.** Open a pull request in [zed-industries/extensions](https://github.com/zed-industries/extensions) that adds or updates `viewspec`, with `path = "editors/zed"`. It needs the same version as `extension.toml`. Follow the [publishing guide](https://zed.dev/docs/extensions/developing-extensions). Zed reviews it.
