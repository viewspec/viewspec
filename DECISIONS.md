# Architecture Decision Records

This file records design decisions for ViewSpec and ViewLayout.

README.md describes the current result. This file describes how and why major language decisions were made.

## ADR-001: Keep `.vl` and `.vsp` as the source of truth

Status: Accepted

### Context

ViewSpec is intended to document UI intent in a platform-independent way. Generated previews and implementations may be useful, but they can drift from the human-authored design.

### Decision

Only `.vl` and `.vsp` files are canonical source documents.

ASCII diagrams, SVG wireframes, Excalidraw files, Figma artifacts, and platform implementations are generated outputs.

### Consequences

- Generated artifacts must not become editable source files.
- Renderers and implementation generators must preserve the intent of the source documents.
- Reviews should focus first on `.vl` and `.vsp` changes.

## ADR-002: Split visual layout from behavior

Status: Accepted

### Context

UI documentation needs to describe both what appears on screen and how the screen behaves. Mixing layout, state, validation, and actions in one language would make the format harder to read and easier to turn into a programming language.

### Decision

Use two DSLs:

- ViewLayout (`.vl`) describes visual hierarchy, layout, spacing, positioning, and visible components.
- ViewSpec (`.vsp`) describes forms, fields, validation, client state, resources, actions, transitions, and exceptions.

### Consequences

- `.vl` must not contain state, actions, validation, persistence, API details, or implementation concepts.
- `.vsp` must not describe visual placement.
- AI agents should read `.vl` first, then connect `.vsp` behavior through visible labels and annotations.

## ADR-003: Stay platform and framework independent

Status: Accepted

### Context

The same UI intent should be usable for React, React Native, Flutter, SwiftUI, native mobile, desktop, and TUI implementations. Framework-specific concepts would bias the language toward one implementation model.

### Decision

The DSL must describe intent, not implementation.

Framework-specific terms are excluded from the language, including React hooks, Context API, Redux, Zustand, Provider, React Query, TanStack Query, HTML, and CSS.

### Consequences

- Humans choose the implementation technology outside the DSL.
- Agents must not choose a target framework automatically.
- Language terms should remain generic even when a target platform has a familiar equivalent.

## ADR-004: Use `transition` instead of `navigate`

Status: Accepted

### Context

Screen movement needs to be represented in `.vsp`, but `navigate` is commonly associated with web routing and mobile navigation APIs.

### Decision

Use `transition "Target"` for movement to another view.

### Consequences

- The language stays neutral across web, mobile, desktop, and TUI targets.
- Implementations may map `transition` to routing, navigation stacks, scene changes, or another platform-specific mechanism.

## ADR-005: Use `match` instead of `sameAs`

Status: Accepted

### Context

Field validation needs a rule for comparing one field with another, such as confirming a password. The name should be short and validation-oriented.

### Decision

Use `match fieldName` for field-to-field equality validation.

### Consequences

- `sameAs` is not part of the language.
- Example: `match password` is the expected rule for confirm-password validation.

## ADR-006: Use `text` instead of `input` as a field type

Status: Superseded by ADR-037

### Context

The field type for ordinary text entry needs a generic name. `input` is strongly associated with HTML and can also mean user input in a broader behavioral sense.

### Decision

Use `type text` for ordinary textual entry.

### Consequences

- `input` remains available as an action section keyword in `.vsp`.
- Field types avoid HTML-oriented naming.
- Initial field types include `text`, `password`, `number`, `select`, `date`, `datetime`, `checkbox`, `radio`, `textarea`, and `file`.

## ADR-007: Keep resources intentionally minimal

Status: Accepted

### Context

Screens often depend on external data, but HTTP methods, URLs, response schemas, DTOs, and caching behavior belong to API or implementation documentation.

### Decision

Represent external read-oriented data with a minimal declaration:

```vsp
resource Products
```

Do not include HTTP methods, URLs, response schemas, or cache-library details in resource declarations.

### Consequences

- `.vsp` can express that a view depends on external data without becoming an API specification.
- Implementation details are supplied by the selected target platform and application architecture.
- Resource invalidation is expressed from actions, not inside resources.

## ADR-008: Put `invalidate` inside action outcomes

Status: Accepted

### Context

Invalidation happens as a consequence of successful actions such as creating, updating, or deleting data. Placing invalidation inside a resource would make it unclear what event causes the resource to become stale.

### Decision

Use `invalidate ResourceName` inside an action's `success` block.

```vsp
action createProduct
  success
    invalidate Products
```

### Consequences

- Resource declarations remain simple.
- Action outcomes clearly describe which resources become stale after success.
- Cache behavior remains implementation-specific.

## ADR-009: Actions are commands, not resource methods

Status: Accepted

### Context

Actions represent user or application intent. Names such as `AuthResource.login` would couple actions to resource ownership and API structure.

### Decision

Use command-style camelCase action names such as `login`, `signUp`, and `createProduct`.

### Consequences

- Actions stay independent from API resources and implementation architecture.
- The DSL avoids object-method modeling.
- Agents map actions to platform code only after the human chooses a target implementation.

## ADR-010: Do not add `global` state scope for now

Status: Accepted

### Context

Client state needs basic scope, but a `global` keyword can imply a specific application architecture or broad shared ownership.

### Decision

Use only:

- `local` for state used inside one screen or module.
- `shared` for state shared across more than one screen or module.

### Consequences

- `global` is not part of the initial language.
- Implementations may still map shared state to any target-specific mechanism.

## ADR-011: Reserve `@` for metadata annotations

Status: Accepted

### Context

The language needs a compact way to attach metadata, such as linking a form to an action. Using `@` as a general keyword prefix would make the syntax noisier and less consistent.

### Decision

Reserve `@` for metadata annotations.

Current usage:

```vsp
form LoginForm @login
```

### Consequences

- `@login` links a form to the `login` action.
- New keywords should not be introduced as `@keyword`.
- Future metadata annotations can reuse the same visual convention.

## ADR-012: Remove framework-oriented modeling concepts

Status: Accepted

### Context

Early language discussions included concepts such as `model`, `owns`, `controller`, `context`, `provider`, and `hook`. These terms either resemble implementation architecture or framework-specific patterns.

### Decision

Remove these concepts from the language.

### Consequences

- ViewSpec remains a UI documentation format, not an application architecture language.
- Agents should not infer framework structures from the DSL.
- State, resources, and actions remain intentionally small and generic.

## ADR-013: Delay Tree-sitter until real examples validate the DSL

Status: Superseded by ADR-030

### Context

Editor support is useful, but structural parser work can prematurely harden language details before the DSL has been tested with enough real-world examples.

### Decision

Start editor support with lightweight syntax highlighting. Add automatic indentation, formatting, and snippets after the grammar stabilizes.

Tree-sitter remains optional and should not be implemented before the DSL is validated with real examples.

### Consequences

- Initial editor work should use a lightweight TextMate-style grammar.
- Parser investment should follow example coverage and renderer needs.
- The project avoids overbuilding editor infrastructure too early.

## ADR-014: First version targets documentation, not a compiler or runtime

Status: Accepted

### Context

ViewSpec can eventually support generated UI implementations, but turning v0.1 into a compiler or runtime would push the project toward programming-language design.

### Decision

The first version targets documentation:

```text
.vl + .vsp
    -> AI agent
    -> generated UI or documentation artifact
```

### Consequences

- The immediate work is grammar, examples, ASCII rendering, SVG rendering, and editor support.
- The project should not introduce executable runtime semantics in v0.1.
- Generated implementation code remains downstream from human-selected target technology.

## ADR-015: Use modern TypeScript and separate code formatting from DSL formatting

Status: Accepted

### Context

The repository will need implementation code for parsers, validators, renderers, and editor tooling. That implementation code has different formatting requirements from ViewLayout (`.vl`) and ViewSpec (`.vsp`) source documents.

Using one formatter for both project code and DSL documents would blur the distinction between implementation tooling and the DSL's own formatting rules.

### Decision

Write repository implementation code in modern TypeScript, using the current Go-native TypeScript toolchain as the compiler/typechecker.

Use ESLint as the baseline linting layer, then add Oxlint on top for fast supported checks and duplicate-rule suppression through `eslint-plugin-oxlint`.

Use Oxfmt as the repository implementation-code formatter.

Keep ViewLayout and ViewSpec formatting as a separate DSL formatter with separate commands.

### Consequences

- `format:code` and `format:code:check` are reserved for TypeScript/JavaScript and project configuration files handled by Oxfmt.
- `lint:eslint` is the baseline ESLint layer.
- `lint:oxlint` runs Oxlint before ESLint, following the `eslint-plugin-oxlint` adoption pattern.
- `lint:code` runs `lint:oxlint` and then `lint:eslint`.
- `format:vl` and `format:vsp` are reserved for future DSL-specific formatters.
- Oxfmt must not be treated as the formatter for `.vl` or `.vsp` documents.
- The DSL formatter must preserve ViewSpec-specific semantics such as declaration order, quoted visible text, indentation-defined hierarchy, and field/action grouping.

## ADR-016: Split implementation into pnpm workspace packages by role

Status: Accepted

### Context

ViewSpec needs distinct implementation surfaces: language parsing and formatting, command-line checks, and editor syntax highlighting. Keeping all implementation code in one package would make package boundaries less clear as renderers and editor integrations grow.

### Decision

Use a pnpm monorepo and split implementation code by role:

- `@viewspec/core` owns `.vl` and `.vsp` parsing and formatting.
- `@viewspec/cli` owns command-line checking and formatting commands.
- `@viewspec/syntax-textmate` owns TextMate grammars for syntax highlighting.
- `@viewspec/renderer-ascii` owns Markdown-compatible preview rendering.
- `@viewspec/renderer-svg` owns SVG preview rendering.

Use Vitest for package tests.

Do not introduce Turborepo yet. pnpm recursive scripts are sufficient until the repository needs build caching, remote cache, or more complex task dependency orchestration.

### Consequences

- `package-lock.json` is not used; `pnpm-lock.yaml` is the package-manager lockfile.
- Root scripts orchestrate workspace package builds, tests, and checks.
- Parsing, formatting, and syntax highlighting can evolve independently while sharing the same language decisions.
- Future editor integrations should be added as separate role packages rather than mixed into `core`.
- Turborepo can be reconsidered when package count, build time, or dependency graph complexity makes pnpm orchestration insufficient.

## ADR-017: Use MIT licensing and maintainer-led open source governance

Status: Accepted; ADR-045 moves the contributing guide and the code of conduct

### Context

ViewSpec is intended to be free and open source for long-term public use. The project needs clear contribution rules, conduct expectations, security reporting guidance, and governance before accepting outside contributions.

### Decision

Use the MIT License and maintainer-led governance.

Add public project documents:

- `LICENSE`
- `docs/community/contributing.md` and `docs/ko/community/contributing.md`
- `.github/CODE_OF_CONDUCT.md` and `docs/ko/community/code-of-conduct.md`
- `docs/community/security.md` and `docs/ko/community/security.md`
- `docs/community/support.md` and `docs/ko/community/support.md`
- `docs/community/governance.md` and `docs/ko/community/governance.md`

### Consequences

- The project remains free to use, copy, modify, publish, and distribute under the MIT License.
- Maintainers remain responsible for preserving the platform-independent DSL boundary.
- Korean-language project guidance is maintained alongside English guidance.

## ADR-018: Allow AI-assisted contributions only with disclosure and human responsibility

Status: Accepted

### Context

The project is designed for humans and AI agents, but accepting unrestricted AI-generated contributions can create review, licensing, quality, and authorship risks.

### Decision

Allow AI-assisted contributions only when contributors disclose meaningful AI assistance, review every submitted change, keep the change reviewable, and accept responsibility for licensing and correctness.

Undisclosed AI-generated pull requests, generated bulk rewrites without an approved plan, and license-unclear generated content are not accepted.

### Consequences

- Pull requests include AI assistance disclosure.
- Maintainers can close AI-generated contributions that are not reviewable or policy-compliant.
- AI usage is treated as assistance, not as a replacement for contributor responsibility.

## ADR-019: Use CalVer and npm provenance-ready public packages

Status: Accepted; ADR-039 supersedes CalVer

### Context

ViewSpec packages should be easy to publish and consume from npm. The user selected CalVer for versioning.

### Decision

Use CalVer format `YYYY.M.PATCH`.

Publishable packages are:

- `@viewspec/core`
- `@viewspec/cli`
- `@viewspec/syntax-textmate`

Renderer packages remain private placeholders until they contain implementation code.

Use npm public access and provenance-capable publishing when available.

### Consequences

- Package versions move from `0.1.0` to CalVer such as `2026.7.0`.
- Public packages declare `files`, `exports` where applicable, `license`, and `publishConfig.access`.
- Release steps are documented in `docs/release/release.md` and `docs/ko/release/release.md`.

## ADR-020: Keep root documentation minimal

Status: Accepted; ADR-045 moves the contributing guide and the code of conduct to the root

### Context

Open source projects need contributor, governance, security, support, AI contribution, and release documents. Keeping all of those files at the repository root makes the root harder to scan and blurs the difference between project entry points and operational policy.

Mermaid's repository and documentation structure influenced this decision: the root should stay focused on entry points and package metadata, while detailed community and release material can live under documentation directories.

### Decision

Keep only high-value entry point and repository metadata documents at the root:

- `README.md`
- `docs/ko/README.md`
- `DECISIONS.md`
- `LICENSE`
- `CHANGELOG.md`
- `AGENTS.md`

Move community and release policy documents under `docs/community/` and `docs/release/`.

### Consequences

- The root directory is easier to scan.
- README can link to detailed policy documents without duplicating their content.
- Korean guide documents can live next to their English counterparts.
- GitHub-specific templates remain under `.github/`.

## ADR-021: Treat ASCII and SVG as human previews, not the primary product

Status: Accepted

### Context

ASCII and SVG renderers are useful because they help humans confirm that `.vl` and `.vsp` files describe the intended UI. However, the original reason for ViewSpec is to give coding agents a compact, structured UI contract that is easier to follow than free-form natural language.

### Decision

Define ASCII and SVG output as derived preview artifacts.

The primary product is the `.vl` and `.vsp` source contract read by humans and coding agents.

### Consequences

- Renderer packages remain secondary to parser, formatter, validation, examples, and agent-facing documentation.
- Rendered previews must never become editable source.
- Roadmap and documentation should explain how agents interpret `.vl` and `.vsp`, not only how humans preview them.

## ADR-022: Add an agent integration surface before framework-specific generation

Status: Accepted

### Context

If agents consume `.vl` and `.vsp` files through ad hoc prompt instructions only, behavior can vary across tools. A guide document and a future MCP server can provide a stable interpretation contract without turning ViewSpec into a runtime or framework-specific generator.

### Decision

Add `docs/agents/` for agent-facing interpretation guidance and MCP planning.

Add a private placeholder package:

```text
@viewspec/mcp-server
```

The MCP server should expose parsing, validation, formatting, relationship extraction, and preview generation. It must not choose frameworks or generate implementation code by default.

### Consequences

- Agents get a dedicated guide for reading `.vl` before `.vsp`.
- MCP work can evolve behind a private package until the tool contract is validated.
- Framework-specific code generation remains outside the initial scope.

## ADR-023: Prefer shared language metadata and LSP for editor autocomplete

Status: Accepted; ADR-030 supersedes the deferral of Tree-sitter, and ADR-031 the editor snippets

### Context

ViewSpec needs autocomplete in VS Code, Zed, WebStorm, and Neovim. Each editor has a different native extension model, but most can consume language intelligence from snippets, shared metadata, or a language server.

The project already has TextMate grammars for syntax highlighting. That is not enough for context-aware autocomplete.

### Decision

Start autocomplete support by exporting shared language metadata from `@viewspec/core` and adding editor snippets.

For richer behavior, prefer a common Language Server Protocol implementation that can serve completion, diagnostics, hover, and formatting to editors that support LSP.

Evaluate WebStorm separately because native JetBrains completion is implemented through IntelliJ Platform plugin APIs such as `CompletionContributor`.

### Consequences

- VS Code, Zed, and Neovim can share most future language intelligence through one language server.
- WebStorm may need a native plugin or an LSP bridge depending on user experience.
- Tree-sitter remains deferred until real-world examples prove that TextMate plus LSP is insufficient.

## ADR-024: Keep Korean translations under `docs/ko`

Status: Accepted

### Context

Maintaining Korean translations next to every English document makes each documentation directory harder to scan. It also mixes source documents and translations in the same listing.

### Decision

Move Korean translation documents under `docs/ko/`, mirroring the English documentation structure where needed.

English source documents link to their Korean translation near the top of each file.

### Consequences

- English documentation directories stay focused on source documents.
- Korean translations are easier to browse from one location.
- Translation links are explicit from each original document.

## ADR-025: Start editor tooling with a VS Code extension package

Status: Accepted; ADR-031 supersedes the folder, the direct use of `@viewspec/core`, the snippets, the CommonJS loader, and the avoidance of bundlers

### Context

ViewSpec needs fast authoring feedback for `.vl` and `.vsp` files. The repository already has parser, formatter, and TextMate grammar packages, so the smallest useful editor integration can reuse those assets.

VS Code supports declarative language features such as TextMate grammars, snippets, and language configuration, plus programmatic formatting providers.

### Decision

Add a private `viewspec-vscode` workspace package under `packages/vscode`.

The package provides file associations, TextMate syntax highlighting, snippets, parser diagnostics, and document formatting by reusing `@viewspec/core`.

Use a small CommonJS loader for VS Code activation and keep the TypeScript extension implementation as ESM output. Avoid bundlers for now so the package does not require dependency build-script approval.

### Consequences

- VS Code becomes the first supported editor integration.
- The implementation reuses existing parser and formatter behavior instead of adding a separate editor formatter.
- LSP, Tree-sitter, Zed, Neovim, and JetBrains integrations remain later phases.

## ADR-026: Define the vocabulary once and reject everything outside it

Status: Accepted

### Context

The first eight UI elements could not describe common screens. A switch, a table, or a dialog had to be written as an `Input` or a `Card`, so two different screens produced the same document. Attributes were not checked at all: `Stack column gpa=md` passed `viewspec check`.

The specification listed attributes as "may include", so tools could not tell a typo from an extension.

### Decision

Define every element, attribute, and keyword in `packages/core/src/language.ts`, with a one-sentence meaning and an example. The parser, completion, hover, and documentation tests all read this definition.

Anything outside the definition is an error, with a suggestion when a similar name exists.

Add an element only when the visible shape cannot be described with the existing ones. The additions were chosen by writing every shadcn/ui component example in ViewLayout.

Appearance that belongs to a design system, such as button variants and colors, stays outside the language. So does current state, such as checked or disabled.

### Alternatives

- Approximate with the first eight elements: rejected because different screens become indistinguishable.
- Report unknown attributes as warnings: rejected because a typo would still pass in continuous integration.
- One element per component, such as `Dialog`, `Sheet`, `Menu`, and `Tooltip`: rejected because they differ only in placement and in what opens them. `Overlay` with `placement` covers them.

### Consequences

- A document that used an undeclared attribute now fails `viewspec check`.
- A new word needs a change in one place, and tests fail until the documentation and highlighting cover it.
- `\"` is the only escape sequence in strings; every other backslash is kept, so `regex "\d"` still works.

## ADR-027: Connect elements to actions with `trigger`

Status: Superseded by ADR-032

### Context

Only a form could name its action. A button outside a form had no connection to an action, and nothing could say that a button opens a dialog.

### Decision

Add `trigger "Label" @actionName` to `.vsp`, with an optional `on` line for interactions other than a press.

Add `open`, `close`, and `toggle` as action outcomes. They name an `Overlay` or `Section` by its text; `open` can also name a `Tab`.

`viewspec check` compares these names with the paired `.vl` file.

### Alternatives

- An attribute in `.vl`, such as `Button "Edit" action=edit`: rejected because ADR-002 keeps behavior out of layout.
- Event names such as `onClick`: rejected because ADR-003 excludes platform terms.
- Identifiers for elements: rejected because labels already connect fields, and a second naming scheme would have to be learned.

### Consequences

- Elements with the same label share a trigger. When a `Section` and a `Link` share a label, the trigger can name the element: `trigger Section "Settings" @toggleSettings`.
- Renaming visible text requires the same change in `.vsp`; `viewspec check` reports the mismatch and suggests the closest label.

## ADR-028: Preview the layout in a browser with an estimated SVG wireframe

Status: Accepted

### Context

A writer could not see whether a `.vl` file describes the intended screen. Editors differ in what they can display, so a preview built into one editor would leave out the others.

### Decision

`@viewspec/renderer-svg` turns a valid `.vl` document into one SVG string without a browser or a layout engine. It estimates text width from character classes.

`viewspec preview <file.vl>` serves that SVG on `127.0.0.1` and pushes a new one on every save. While the document has problems, the page lists them and keeps the last wireframe.

Content that is hidden at first, an `Overlay` or a `Tab` after the first, is drawn below the screen instead of on top of it, so one picture shows the whole document.

### Alternatives

- HTML and CSS output: rejected because the result cannot be placed in documents and pull requests, and it invites styling.
- A preview panel in each editor: postponed. It can reuse the same renderer.
- Measuring text with real fonts: rejected because it needs a browser or a font file, and a wireframe does not promise exact sizes.

### Consequences

- `@viewspec/renderer-svg` is now a public package, because the CLI depends on it.
- The release command publishes every package that is not private, so a new public package does not need a change there.
- A long text can be drawn slightly wider or narrower than its frame suggests.

## ADR-029: Serve every editor from one language server in the CLI

Status: Accepted

### Context

ADR-023 chose the Language Server Protocol for completion. It left open how an editor finds the server and how a writer who does not know the syntax starts a document.

### Decision

`@viewspec/language-server` answers from the vocabulary in `@viewspec/core` and has no rules of its own. Editors start it with `viewspec lsp`, so a writer installs one package for the command line and for every editor.

Completion reads the text around the cursor instead of the syntax tree, because a line that is being typed is not valid yet. In `.vsp` it offers the labels of the paired layout and the names declared in the document.

A new document starts from a whole-document suggestion in an empty file or from `viewspec init`. Both use the same templates, and both draft a `.vsp` from an existing `.vl` with `draftViewSpec`. A draft contains only what the layout shows: fields, triggers, and actions without outcomes, except that a link leads to a view with its name.

### Alternatives

- Completion data in each editor extension: rejected because the copies would drift apart.
- A separate `viewspec-language-server` command: rejected because it is a second thing to install and to keep at the same version.
- Asking a language model to write the draft: rejected because the result would differ on every run and need a network connection.

### Consequences

- Editors without snippet support receive the same suggestions as plain text.
- The code action that creates a `.vsp` appears only in editors that can create files from a server edit. The other two ways work everywhere.
- Labels without Latin letters become numbered names, such as `field1`, because identifiers are ASCII. The writer renames them.

## ADR-030: Add Tree-sitter grammars next to the TextMate grammars

Status: Accepted

### Context

ADR-013 delayed Tree-sitter until real examples had tested the language. There are now 90 examples of each format. Neovim and Zed highlight through Tree-sitter, and Zed supports nothing else.

### Decision

Keep one grammar per format in `grammars/tree-sitter-viewlayout` and `grammars/tree-sitter-viewspec`. VS Code keeps the TextMate grammars, because it does not read Tree-sitter grammars.

A Tree-sitter grammar describes the shape of a line and accepts names it does not know. `@viewspec/core` stays the only place that decides whether a name is valid.

Indentation is read by a small C scanner that both grammars share. The generated parser is committed, because Zed and Neovim compile it from the repository.

### Alternatives

- Semantic tokens from the language server only: rejected because Zed needs a grammar before it recognizes a language, and a file would have no colors until the server starts.
- One grammar for both formats: rejected because the formats share only strings and indentation.
- The full vocabulary in the grammar: rejected because every new element would have to be added twice.

### Consequences

- A new element or attribute needs no grammar change. A new structural keyword in `.vsp` does, and a test fails until it is highlighted.
- Contributors who change a grammar run a generator and commit its output.
- The highlight queries are copied into two editor folders, because each editor reads only its own extension. A test compares the copies.

## ADR-031: Connect each editor with a thin extension

Status: Accepted

### Context

ADR-029 gives every editor one language server. The VS Code extension from ADR-025 still had its own diagnostics, formatting, and snippets, and Neovim and Zed had no extension.

### Decision

An editor extension contains only what the server cannot provide: file types, highlighting, indentation while typing, and how to start the server.

Extensions live in `editors/` and grammars in `grammars/`, so that `packages/` holds only what other programs import or run. `packages/vscode` and `packages/syntax-textmate` moved there; the npm name `@viewspec/syntax-textmate` stays.

Editors indent only the line that Enter starts. They do not indent lines that are moved or pasted, because indentation is the hierarchy and a silent change would still be a valid document.

The VS Code extension bundles the server, because its users expect an extension to work right after installing it. The Neovim and Zed extensions start the `viewspec` command that is installed on the machine, because their users already manage such commands themselves.

The VS Code bundle is made with rolldown, which is already in the workspace through Vitest and needs no build script. This replaces the CommonJS loader. The static snippets are removed, because the server offers the same text where it is valid.

### Alternatives

- VS Code also starts the installed command: rejected because a missing command would be the first thing a new user sees.
- Zed and Neovim download the server: rejected until the package is on npm. It also hides which version runs.
- Neovim starts `node_modules/.bin/viewspec` when it exists: rejected as a default, because opening a file in an untrusted project would run its code. The README shows how to choose it.

### Consequences

- A change in the server reaches Neovim and Zed when `@viewspec/cli` is updated, and VS Code when the extension is released.
- The names of the lines that indent the next one are repeated in three extensions. A test compares them with the vocabulary.
- JetBrains IDEs still need a separate evaluation.

## ADR-032: Write interactions as sentences

Status: Accepted; steps with unknown words replaced by ADR-036

### Context

A trigger named an action, and the action listed the outcome, so every button needed two blocks and a name. State used the type notation of TypeScript, and `on hover` assumed a pointer. The notation could not say which value a text shows, that table rows are samples, or when a text such as "No results." is visible.

Claude Haiku 5.5 read and wrote four notations, five times each: sentences, sentences with a marker in the layout, Gherkin, and pseudo code. Sentences were read best (66 of 70 answers, 70 of 70 after rewording the repeated items). In the writing task, wording varied most in Gherkin. The questions were written by the author of the notations, so this shows a direction and not a proof.

### Decision

`when "Label" is pressed` lists its steps directly. `action` stays for forms, for work that can fail, and for reuse through `run`.

Types are words: `text`, `list of text`, `optional number`. The name of a resource is also a type.

Interactions are a closed list, and the ones that need a pointer name the alternative, such as `is pointed at or pressed`.

`show` connects values, conditions, and repeated items to the layout. The layout document stays free of them. `List` can have a text, because `show` needs a name to point to.

A step that starts with an unknown word is a description. `check` warns when that word resembles a step. Warnings do not fail `check`.

One line holds one statement, without continuation lines.

`regex` accepts only patterns that programming languages read alike.

### Alternatives

- Gherkin: rejected because it was the longest, and its free sentences leave nothing to check or complete. A tool could still generate Gherkin from a spec.
- Pseudo code (`on press`, `for each`): rejected because it looks like a programming language and was read worst.
- A `sample` marker in the layout: rejected because it did not help the reader.
- Formulas such as `goal + 10`: rejected because they lead to a programming language. `update goal "10 more"` tells the reader.
- Rejecting unknown steps: rejected because every screen has something the list lacks, such as copying text.
- Accepting the earlier notation as well: rejected because nothing has been published. The errors say what to write.

### Consequences

- Every spec document written before this decision must change.
- The first words of steps are listed in the vocabulary and in both highlighting grammars. Tests compare them.
- `Grid` and cards have no text, so repeated cards cannot be named yet.

## ADR-033: Say what stays in place with one word

Status: Accepted

### Context

People explain to an agent, again and again, that a send button stays at the bottom right of its field, or that a header stays while a table scrolls. The language had `Scroll`, but no word for what does not move, how tall a region gets, or what scrolling causes. Ten common patterns from shadcn/ui, React Aria, Starlight, NN/g, and MDN were written down. Nine of them needed something the language lacked.

### Decision

`pin` names the side at which an element stays, relative to the closest region that moves in that direction. It covers sticky headers, frozen columns, floating buttons, and buttons inside a field.

`Input` and `TextArea` can contain buttons, icons, and texts, which must have a `pin`.

`lines` limits text, `height` limits a `Scroll`, and `follow`, `snap`, and `peek` say how a `Scroll` behaves. A value that fits only one element, such as `width=anchor`, is an error elsewhere.

What scrolling causes belongs to the spec document: `is scrolled to the end`, `comes into view`, and `show "Latest messages" when "Messages" is not at the end`.

### Alternatives

- Separate words for sticky, fixed, and absolute: rejected because they describe how the web implements it, and the difference follows from where the element is written.
- A `Footer` or `Header` element: rejected because the layout has no reserved names for parts of a page, and they cannot place a button in a corner.
- Height for an `Overlay`: rejected because a `Scroll` inside it says the same.
- Exact sizes and distances: rejected because the design system decides them.

### Consequences

- The wireframe marks a pinned element with a thick line, because a still picture cannot show what moves.
- Pinch, swipe, voice, and other input that scrolling does not cover still has no word. Neither has a timer. ADR-040 covers other things that happen without the user.

## ADR-034: Release the Neovim extension from its own repository

Status: Accepted

### Context

Neovim plugin managers expect a plugin at the root of a repository. The extension lives in `editors/neovim`, and its parsers are built from `grammars/`. Installing it needed several lines of setup and a clone of everything.

### Decision

Development stays in this repository. Each release copies the extension, the generated parsers, and the license to `viewspec/viewspec.nvim`. Nothing is edited there.

The tests run the assembled copy, not the source folder.

### Alternatives

- Moving the editor extensions to repositories of their own: rejected because a new word in the language changes the grammar, the queries, and the server together, and one test run checks that they agree.
- Copying on every change to `main`: rejected because the grammar would then be ahead of the released `viewspec` command.
- Keeping only the subfolder: rejected because lazy.nvim does not load `plugin/` from a subfolder without extra setup.

### Consequences

- The copy needs a deploy key, and problems reported there belong here.

## ADR-035: Teach agents to write with a skill in this repository

Status: Accepted

### Context

The agent guide explains how to read the files. An agent that had to write them looked for the grammar on the web and learned the rest from the errors of `check`.

### Decision

`skills/viewspec` holds one skill for writing, changing, and building. It contains both specifications, so an agent needs no network. The skill adds only what a grammar cannot say: how to choose between words, and the mistakes that `check` does not find.

### Alternatives

- A plugin for one agent: rejected because the skill format is shared by many agents.
- Links to the specifications: rejected because an installed skill is copied without the rest of the repository.
- An MCP server first: rejected because writing two text files needs no new tools. The plan in `docs/agents/mcp-integration.md` stays.

### Consequences

- The specifications exist twice. A test fails when they differ.

## ADR-036: Reject steps that start with an unknown word

Status: Accepted

### Context

On 0.0.1 only the step words were checked. A typo such as `opne "Menu"` was at most a warning, and `zebra crossing` passed silently.

This replaces two choices of ADR-032: "A step that starts with an unknown word is a description" and "Rejecting unknown steps: rejected".

### Decision

A line under `when` or `success` that does not start with a step word is an error. A description starts with `do`, which accepts any words, so nothing that could be said before is lost.

A `do` line that quotes a text missing from the layout is also an error.

### Alternatives

- Keeping the warning for words that resemble a step: rejected because other unknown words still pass, and warnings do not fail `check`.
- Also accepting the old notation: rejected because it would keep the silent mistakes, and the release is recent.

### Consequences

- Documents written for 0.0.2 or earlier with free-word steps now fail `check`. The fix of the error says how to repair them.
- Both highlighting grammars color `do` as a step. An unknown line still looks like a comment.

## ADR-037: Let each file say one thing and check what joins them

Status: Accepted

### Context

ADR-002 split layout from behavior but did not say how to decide where something belongs. `.vsp` repeated in `type` what the control in the `.vl` already said, and in six fields of five examples the two disagreed without any error. The two files could also name different screens.

This refines ADR-002 and replaces ADR-006.

### Decision

`.vl` says what is visible and where. `.vsp` says what changes and why. To place something, ask whether saying it needs a user action, a value, data, or a failure: if so it belongs in `.vsp`, otherwise in `.vl`.

The files connect only through the screen name and visible texts, and both are checked:

- `type` takes only `password`, `number`, `date`, `datetime`, or `file`, and only on a field whose control is an `Input`. A field without `type` is text entry, or takes the kind of its control.
- The `screen` names of a pair must be equal.

### Alternatives

- Keeping `type` and reporting only a contradiction: rejected because the same thing would still be written twice.
- Also accepting the old notation: rejected because the release is recent and each error says how to fix it.
- Moving `pin`, `follow`, and the like to `.vsp`: rejected because how the space moves is layout.

### Consequences

- Documents written for 0.0.2 or earlier with `type text`, `select`, `checkbox`, `radio`, or `textarea`, with `type` beside another control, or with two screen names now fail `check`.
- A numeric or date value entered in an `Input` still says so with `type`.

## ADR-038: Warn about names that nothing uses

Status: Accepted

### Context

A `.vsp` could declare an action that nothing runs, or a resource or a state value that no line names, without any message. Such a declaration is usually a leftover or a missing line.

### Decision

`check` warns about an unused `action`, `resource`, or `state` value. These are warnings because an unused name is not wrong grammar. They are computed from the `.vsp` alone. `shared` values are excluded because another screen may use them.

A form annotation or `run` uses an action. A value or a resource is used when its name appears as a whole word in `show`, `update` (its note included), `persist`, `invalidate`, a `do` line, or an `input` or `output` entry. A resource is also used as the type of a `state` or `shared` value. Unused names are reported only when the document has no error, because a broken line may be the one that uses a name.

### Alternatives

- A separate `lint` command: rejected because `check` already does this work.

### Consequences

- A name that is only mentioned in free words counts as used, so some leftovers go unreported.

## ADR-039: Use SemVer, starting again at 0.1.0

Status: Accepted; ADR-044 renumbers the CalVer releases

### Context

ADR-019 chose CalVer. ViewSpec is a language: a release decides which files are valid. A CalVer number does not say whether existing files still work.

`2026.12.2` looked like a patch, but it made several kinds of lines errors, including `type text`, which `2026.12.1` required. npm installs it for `^2026.12.0` without asking. It broke an example of the project's own website.

The packages had been public for two days, and the VS Code Marketplace counted one install, so a change costs little now.

### Decision

The npm packages, the tags, and the Neovim and Zed extensions use SemVer and start at `0.1.0`. While the first number is `0`, a change that breaks files, commands, or exports raises the second number, and every other change raises the third. `docs/release/release.md` defines what breaks.

The VS Code extension keeps `YYYY.M.PATCH` as its own version. VS Code updates only to the highest version, so an installed `2026.12.2` would never update to `0.x`.

The publish workflow names the npm tag `latest` and marks the GitHub release as the latest. The npm CLI refuses a lower version without that tag; pnpm, which the workflow uses, does not, so there the tag only states the intent. GitHub otherwise picks the latest release from the date and the version, and may keep showing `v2026.12.2`.

The `2026` versions stay on npm, marked as deprecated once `0.1.0` is out. Without that mark, pnpm 11 can still choose `2026.12.2` for `latest` while a newer version is less than 24 hours old.

### Alternatives

- Keep CalVer: rejected because users cannot see a breaking change, and npm's version ranges install it.
- Start at `1.0.0`: rejected because the language still changes, and `1.0.0` promises stability.
- Start above `2026`, such as `2027.0.0`: rejected because the first number would look like a year forever.
- Unpublish the `2026` versions: rejected because it breaks projects that already installed them, and their numbers cannot be used again.

### Consequences

- `0.1.0` is newer than `2026.12.2` although it sorts lower. A project that depends on a `2026` version must change its range once.
- A tool that picks the highest tag, such as lazy.nvim with `version = "*"`, stays on `v2026.12.2`. The documented installation follows the main branch and is not affected.
- The VS Code extension shows another number than the CLI.

## ADR-040: Say what starts without the user with `when`

Status: Accepted

### Context

Every line under `when` started with something the user did to an element. A screen that loads its list again each time it is shown, or a car screen that closes a search box once driving starts, had no place in either file. It ended up in a `do` step under an unrelated line, or outside the documents.

The words have to fit a web page, a phone, a desktop window, a watch, and a car.

### Decision

`when` takes two more subjects:

- `when the screen opens` and `when the screen closes`. Coming back from another screen opens it, and a system back action closes it. An `Overlay` on top, switching to another app, and the display turning off are neither. Closing may not run when the app is forced to end, so nothing that must be kept is saved there.
- `when <value> becomes true`, `false`, `empty`, or `not empty`, with a value of `state` or `shared`, or a `resource`. It runs once at the change while the screen is open, and not when the value is already so as the screen opens.

`show` keeps `is`, which means "for as long as". The change gets its own word, `becomes`. The `.vl` language does not change.

### Alternatives

- `when <value> is true`: rejected because `is` already means "for as long as" in `show`. Three AI models read each wording five times: with `is`, 13 of 15 readings could not tell whether the line runs again, and with `becomes`, 15 of 15 read it as once, at the change, and not at opening.
- A `lifecycle` block or annotations: rejected because they are a second way to say `when`.
- Also running a `becomes` line at opening when the value is already so: rejected because all 15 readings understood `becomes` otherwise.

### Consequences

- A timer, moving the focus, and "only the first time" still have no word.
- Two lines that change each other's value are not checked for a loop.

## ADR-041: Say when something cannot be used with `disable`

Status: Accepted

### Context

A submit button that cannot be pressed until every question is answered had no place in either file. It ended up in a `do` step under an unrelated line, or outside the documents.

The words have to fit a web page, a phone, a desktop window, a watch, and a car.

### Decision

`.vsp` takes a new top-level line, `disable "Label" when <value> is true`, `false`, `empty`, or `not empty`, with a value of `state` or `shared`, or a `resource`. It names a `Button`, a `Link`, an input control, an `Option`, or a `Tab`.

While the value is so, the element stays visible and looks unusable, pressing it does nothing, and its `when` does not run. With several lines for a label, any one of them is enough. A disabled submit button also means that the form is not submitted another way, such as with Enter. Typed text stays visible, and the implementation decides about focus. The `.vl` language does not change.

### Alternatives

- An attribute such as `disabled` in `.vl`: rejected because the state comes from a value. ADR-002 keeps state out of the layout, and ADR-026 keeps current state, such as disabled, out of it.
- A `do` step: rejected because it does not say whether the element looks unusable, and `check` cannot read it.
- A default such as "disabled while the action runs": rejected because nothing in the files would say it.

Three AI models read the line five times each. In 14 or 15 of the 15 readings it meant visible but unusable, any line is enough, pressing does nothing, and usable again afterwards. All 15 said that it does not tell what Enter does, so the specification says it.

### Consequences

- Read-only and two conditions joined by "and" still have no word. For the latter, declare one value for both.
- `check` does not require the screen to show why something is disabled. The specification advises it.
- `disable` does not say what a button does, so the warning about a button that no `when` line mentions stays.

## ADR-042: Pair a spec with its layouts by file name

Status: Accepted; ADR-047 makes the frame around a screen an exception to copying a common layout

### Context

A `.vsp` named its one layout with a line such as `uses "./login.vl"`. A screen often needs more than one arrangement, such as one for a mobile and one for a wide window, while what it does stays the same. With `uses`, each arrangement needs either a copy of the `.vsp` or a list of paths in it. In all 100 example pairs, the two files already had the same name.

### Decision

- `orders.vsp` describes `orders.vl` and every `orders.<name>.vl` in the same folder. The screen's file name is everything before the first dot. `<name>` is free and means nothing to the language.
- Pairing ignores the Unicode normalization form of a file name, because macOS can store a Korean name decomposed. It is case-sensitive on every disk, so that a pair on macOS is also a pair on Linux.
- The same text in several layouts is the same thing. A text, a field, or an open target needs to be in at least one layout. Missing from the others is not reported.
- `uses` is removed. Writing it is an error whose quick fix removes the line.
- A `.vsp` with no layout, a layout with another `screen` name, and a `.vsp` with a second dot in its name are errors.
- `check` prints each pair, and each `.vl` that has no `.vsp`.

### Alternatives

- Keeping `uses` with several paths: rejected because a new arrangement changes the `.vsp`, and each path repeats the file name.
- Warning about a text that some layouts do not have: rejected because a text that only the mobile layout has is normal, so the warning would appear on a correct pair.
- Accepting `uses` and ignoring it: rejected because it would be two ways to say one thing, and a wrong path would look valid.

### Consequences

- Every `.vsp` with a `uses` line fails `check` until the line is removed, and a pair whose files had different names must be renamed.
- A `.vsp` alone does not say which layouts it has, so a reader needs the list of files and the rule. `check` prints the pairs for that reason. In cold readings by language models, nine of nine answers were right with the file list and the rule, and six of nine with the list alone. With only the `.vsp`, all nine said they could not tell, and none answered wrongly.
- One layout can no longer serve two `.vsp` files, and the two files of a screen must be in the same folder. Screens with different names could not share a layout with `uses` either, because the `screen` names had to match. Until an element that includes a shared layout exists, a common layout is copied. That element is held back because it would bring behavior from another `.vsp` through the `.vl`. Adding it, or an optional path line, later breaks no file.

## ADR-043: Say which place with `in`

Status: Accepted

### Context

A `.vsp` names an element by its visible text, and a line applies to every element with that text. A screen with two dialogs has two "Cancel" buttons that can do different things, and the language had no word for which one. An agent that builds from such files gives both the same behavior. No example has a text in two `Overlay`s that a `when` line names, so the case is rare, but wrong without a word for it.

### Decision

- `in "area"` after the text of a `when` or `disable` line narrows it to what is inside an `Overlay`, `Section`, `Tab`, `List`, or `Table`, named by its text.
- Without `in`, a line applies to every place. Where several lines reach one place, the narrower one applies, and `when` lines compete only within one interaction.
- A line without `in` is an error when two or more `Overlay`s of one layout have a place of its text that no line with `in` covers. Only lines of the same keyword count, and for `when` of the same interaction.

### Alternatives

- Requiring `in` for every text that stands in several places: rejected because a text on the screen and in one `Overlay` is usually the same thing, and every such line gets longer.
- A block around lines that names the area: rejected because it is a second way to indent `when`.
- Narrowing by element name only, such as `when Button "Cancel"`: it exists, but two dialogs both have a `Button "Cancel"`.
- Letting any line with `in` settle an `Overlay`: rejected because a line about another text would hide an ambiguous one.

### Consequences

- A document with a text in two `Overlay`s and a line without `in` was valid and now fails `check`.
- A drafted `.vsp` writes `in` for a button text in two or more `Overlay`s, so that the draft passes `check`.
- The unused button warning is about places, so a button can be reported although a line names its text.
- Two areas with the same title cannot be told apart, and the screen outside every area has no name.
- `show` cannot be narrowed, because `in` there already says where a value is shown.


## ADR-044: Give the CalVer releases SemVer numbers

Status: Accepted

### Context

ADR-039 moved to SemVer at `0.1.0` and left the three earlier releases with CalVer numbers. Those sort above every `0.x`, so the history reads out of order and a tool that picks the highest tag picks a CalVer one.

### Decision

The changelog, the documents, the tags, and the GitHub releases use SemVer numbers for these releases too.

| CalVer | SemVer | Why |
| --- | --- | --- |
| `2026.12.0` | `0.0.1` | The first release. |
| `2026.12.1` | `0.0.2` | It only adds features. |
| `2026.12.2` | part of `0.1.0` | `0.1.0` does the same, and the change broke files, so the version rules raise the second number. |

The npm versions stay, because npm cannot rename a version. The `package.json` in the old commits keeps its CalVer number, and the VS Code extension stays on CalVer (ADR-039).

### Alternatives

- `0.0.3` for `2026.12.2`: rejected because `0.1.0` does the same and is on npm, and a change that breaks files raises the second number.
- Rewriting ADR-019 and ADR-039: rejected because they record why the format changed.

### Consequences

- The `v2026.12.*` tags and their releases are gone, so links to them stop working.
- A tool that picks the highest tag now picks a SemVer version.

## ADR-045: Keep the contributing guide and the code of conduct at the root

Status: Accepted

### Context

ADR-020 moved community documents under `docs/community/` to keep the root easy to scan. A newcomer looks for `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md` in the root, and reached the guide through a file in `.github/` that only pointed on to `docs/community/`.

### Decision

- `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md` are in the root. No other copy or pointer file exists for them.
- Their Korean versions stay in `docs/ko/community/`, and a link under the title of each English file leads to its Korean one.
- This replaces the paths of these two files in ADR-017 and the part of ADR-020 about them. Security, support, governance, AI policy, and release documents stay where ADR-020 put them.
- A test checks that the relative links in the Markdown files lead to files that exist.

### Alternatives

- Keeping the guide in `docs/community/` with a pointer in `.github/`: rejected because a reader opens two files to read one.
- Putting both files in `.github/`: rejected because a reader of the file list does not see them.

### Consequences

- The root has two more files.
- Links to the old paths from outside the repository stop working. The website has two, which change with its own repository.

## ADR-046: Let `Text` be hidden from the screen

Status: Accepted

### Context

A `.vl` could not hold text that only assistive technology, such as a screen reader, reads. `label=hidden` kept the name of an element, but `Text` did not take it. Such a text went into a `do` line of the `.vsp` or was left out, and `check` could not hold it to anything.

### Decision

- `Text` takes `label=hidden`. The text is not drawn and is for assistive technology. No new word is added.
- A `.vl` still describes what is visible. A hidden `Text` belongs in it all the same: it is content the user gets on every platform, and no user action, value, data, or failure is needed to say it (ADR-037).

### Alternatives

- A `Progress` with no name: rejected because the implementation decides whether assistive technology skips it, and `check` could no longer find a forgotten name.
- A `decorative` attribute: rejected for the same reason.
- A `do` line only: rejected because nothing checks the text.

### Consequences

- `show` names a hidden `Text` like any other text. It says when the text is there, not that it is read out; an announcement stays a `do` step.
- The wireframe leaves a hidden `Text` out, so it shows less than the document holds.

## ADR-047: Name the frame around a screen in `summary`

Status: Accepted

### Context

A header and a tab menu surround many screens. They can be written once, as a screen of their own, but nothing in the other files said that those screens appear inside it, so a person or an agent that read one pair of files did not see the frame (issue #31).

### Decision

- A frame is a screen of its own. The `summary` of each of its layouts says where the screen inside goes.
- Every layout of a screen shown inside it names the frame's screen in its `summary`, such as `summary "A month of days, shown inside the screen \"Shell\""`.
- No syntax is added.

### Alternatives

- A line such as `within "Shell"`: held back. It says what the `summary` sentence already says. The frame itself is not what gets copied, so a word would make files easier to find, not shorter. Checking it would need to find another file, which ADR-042 removed together with `uses`, and a second word for the place where the screen goes.
- A sentence in a README: rejected because a reader of one pair of files misses it.
- An element that includes the frame: held back, as in ADR-042.

### Consequences

- The frame around a screen is an exception to ADR-042's rule that a common layout is copied: it is written once and named.
- `check` does not verify the name, so a renamed or missing frame is not reported.
- The question of a word reopens when a person or an agent misses the frame although the `summary` names it. Such a word would belong in the `.vl`, because saying it needs no action, value, data, or failure (ADR-037).
