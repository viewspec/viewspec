<div align="center">
  <img src="docs/images/logo.png" alt="" width="112">
  <h1>ViewSpec</h1>
  <p>Describe a screen in plain text, once, for every platform.<br>People can review it, and AI coding agents can build from it.</p>
  <p>
    <a href="https://www.npmjs.com/package/@viewspec/cli"><img src="https://img.shields.io/npm/v/%40viewspec%2Fcli?label=npm&amp;color=CB3837&amp;logo=npm" alt="npm version"></a>
    <a href="https://marketplace.visualstudio.com/items?itemName=viewspec.viewspec-vscode"><img src="https://img.shields.io/badge/VS_Code-Marketplace-0078D4?logo=data:image/svg%2Bxml;base64,PHN2ZyBmaWxsPSJ3aGl0ZSIgcm9sZT0iaW1nIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI%2BPHBhdGggZD0iTTIzLjE1IDIuNTg3TDE4LjIxLjIxYTEuNDk0IDEuNDk0IDAgMCAwLTEuNzA1LjI5bC05LjQ2IDguNjMtNC4xMi0zLjEyOGEuOTk5Ljk5OSAwIDAgMC0xLjI3Ni4wNTdMLjMyNyA3LjI2MUExIDEgMCAwIDAgLjMyNiA4Ljc0TDMuODk5IDEyIC4zMjYgMTUuMjZhMSAxIDAgMCAwIC4wMDEgMS40NzlMMS42NSAxNy45NGEuOTk5Ljk5OSAwIDAgMCAxLjI3Ni4wNTdsNC4xMi0zLjEyOCA5LjQ2IDguNjNhMS40OTIgMS40OTIgMCAwIDAgMS43MDQuMjlsNC45NDItMi4zNzdBMS41IDEuNSAwIDAgMCAyNCAyMC4wNlYzLjkzOWExLjUgMS41IDAgMCAwLS44NS0xLjM1MnptLTUuMTQ2IDE0Ljg2MUwxMC44MjYgMTJsNy4xNzgtNS40NDh2MTAuODk2eiIvPjwvc3ZnPg%3D%3D" alt="VS Code Marketplace"></a>
    <a href="https://open-vsx.org/extension/viewspec/viewspec-vscode"><img src="https://img.shields.io/badge/Open_VSX-extension-C160EF?logo=eclipseide&amp;logoColor=white" alt="Open VSX"></a>
    <a href="https://github.com/viewspec/viewspec/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/viewspec/viewspec/ci.yml?branch=main&amp;label=CI&amp;logo=githubactions&amp;logoColor=white" alt="CI status"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3DA639?logo=opensourceinitiative&amp;logoColor=white" alt="MIT license"></a>
  </p>
  <p><a href="docs/ko/README.md">한국어</a> · <a href="https://viewspec.github.io">Website</a> · <a href="#quick-start">Quick start</a> · <a href="#editors">Editors</a> · <a href="#documentation">Documentation</a> · <a href="#contributing">Contributing</a></p>
</div>

Some everyday things take a paragraph to explain to an AI: *"Keep the send button at the bottom right inside the field. The field grows with the text, but only up to six lines, and then it scrolls…"* In ViewSpec it is `pin=bottom-right` and `lines=1-6`.

```vl
screen "Message Composer"

View
  Form
    TextArea "Message" label=hidden placeholder="Ask anything" lines=1-6
      Button "Add files" label=hidden pin=bottom-left
        Icon "plus"
      Button "Send" label=hidden pin=bottom-right
        Icon "arrow-up"
```

<img src="docs/images/message-composer.svg" alt="Wireframe of a message field with a button in each lower corner">

A screen has two small files. Neither names a platform, framework, or UI library; you choose those when you build.

| File | Describes | Example |
| --- | --- | --- |
| `.vl` (ViewLayout) | what the user sees | `Button "Send" pin=bottom-right` |
| `.vsp` (ViewSpec) | what the screen does | `when "Send" is pressed` |

The file name pairs them: `chat.vsp` belongs to `chat.vl`, and to other arrangements of the same screen such as `chat.mobile.vl`.

## Examples

### A chat that follows new messages

The list stays at the newest message until the user scrolls up. Then a button leads back.

```vl
screen "Chat"

View
  Scroll vertical height=md follow=end
    List "Messages" label=hidden
      Text "How do I reset it?"
      Text "Press and hold the button for five seconds."
      Text "The light blinks now."
      Text "Good. Let go, and it starts again."
    Button "Latest messages" pin=bottom
      Icon "arrow-down"
```

<img src="docs/images/chat.svg" alt="Wireframe of a chat with a Latest messages button at the bottom">

```vsp
screen "Chat"

resource Messages

show each item in Messages like the samples in "Messages"
show "Latest messages" when "Messages" is not at the end

when "Messages" is scrolled to the start
  do load earlier messages and keep the message being read in place

when "Latest messages" is pressed
  do scroll to the last message
```

### A table whose header and first column stay

```vl
screen "Payments Table"

View
  Scroll vertical height=sm
    Scroll horizontal
      Table "Payments" label=hidden
        Row header pin=top
          Text "Customer" pin=left
          Text "Email"
          Text "Status"
          Text "Amount"
        Row
          Text "Ken"
          Text "ken@example.com"
          Text "Paid"
          Text "$316.00"
        Row
          Text "Abe"
          Text "abe@example.com"
          Text "Paid"
          Text "$242.00"
        Row
          Text "Silas"
          Text "silas@example.com"
          Text "Failed"
          Text "$874.00"
        Row
          Text "Carmella"
          Text "carmella@example.com"
          Text "Paid"
          Text "$721.00"
```

<img src="docs/images/payments-table.svg" alt="Wireframe of a payments table that is cut off below the third row">

The thick lines mark what stays in place.

More examples: [ten everyday patterns](examples/patterns/README.md), every [shadcn/ui component](examples/shadcn/README.md), and whole screens such as [login](examples/login) and a [product catalog](examples/ecommerce). [Orders](examples/orders) is one screen with a mobile layout, a desktop layout, and one `.vsp`.

## Quick start

Requires Node.js 22 or later.

```bash
npm install --global @viewspec/cli
viewspec init screens/login --template form
viewspec preview screens/login.vl
```

`init` writes `login.vl` from a template and a first `login.vsp` for it. `viewspec init screens/login.mobile` adds another layout of the same screen, `login.mobile.vl`. `preview` prints a local address that shows the wireframe and updates every time you save.

Before you hand the files to someone, check them:

```bash
viewspec check "screens/**/*.{vl,vsp}"
```

`check` points at each mistake, and at names in the `.vsp` that no layout of the screen has. It also prints which layouts each `.vsp` was read with.

### Let an AI agent install it

Paste this into your coding agent:

```text
Install ViewSpec for me.

1. Check that Node.js 22 or later is installed, then run: npm install --global @viewspec/cli
2. Ask me which editor I use and set it up:
   - VS Code: install the extension viewspec.viewspec-vscode
   - Neovim: follow https://raw.githubusercontent.com/viewspec/viewspec/main/editors/neovim/README.md
   - Zed: clone https://github.com/viewspec/viewspec, follow https://raw.githubusercontent.com/viewspec/viewspec/main/editors/zed/README.md
     and tell me the step that I have to do in Zed
   - another editor: follow https://raw.githubusercontent.com/viewspec/viewspec/main/docs/editor-support.md
3. Install the ViewSpec skill for this agent, so that you can write the files: npx skills add viewspec/viewspec
4. In a new temporary folder, run: viewspec init login --template form
   Then run: viewspec check login.vl login.vsp
   It exits with 0 and reports no error when the files are correct.
5. Tell me what you installed, what you changed, and the result of the check.

Ask me before you change a settings file or install anything else.
```

### Let an AI agent write and build it

The [ViewSpec skill](skills/viewspec/SKILL.md) teaches a coding agent both languages. It works with Claude Code, Codex, Cursor, and other agents that read skills:

```bash
npx skills add viewspec/viewspec
```

Describe the screen in your own words, and review the wireframe:

```text
Write screens/checkout in ViewSpec: the order on the left scrolls, the total and the Pay button always stay visible, …
```

Then name your platform:

```text
Build screens/checkout.vl and screens/checkout.vsp with SwiftUI.
```

The same two files work for a web page, a mobile app, a desktop app, or a terminal. Only the last word of the request changes. For an agent without skills, add "Read https://raw.githubusercontent.com/viewspec/viewspec/main/docs/agents/agent-guide.md first."

## Editors

Completion with explanations, mistakes while you type, fixes, formatting, and highlighting:

- [VS Code](editors/vscode/README.md)
- [Neovim](editors/neovim/README.md)
- [Zed](editors/zed/README.md)
- [any editor with a language server client](docs/editor-support.md#other-editors)

You do not need to know the grammar to start. An empty `.vl` file offers templates, and an empty `.vsp` file offers a draft made from its layout.

## What ViewSpec is not

It is not a programming language, a UI runtime, a code generator, or a design system. It describes intent. Colors, exact sizes, and components belong to the project that builds the screen.

The `.vl` and `.vsp` files are the source. Wireframes are only drawn from them.

## Documentation

- [Why ViewSpec](docs/why.md): the problem, the principles, and when you do not need it
- [ViewLayout](docs/viewlayout-spec.md) and [ViewSpec](docs/viewspec-spec.md): every word of the two languages
- [Agent guide](docs/agents/agent-guide.md) and [interpretation guide](docs/interpretation-guide.md): how to read the files
- [Rendering guide](docs/rendering-guide.md): how wireframes are drawn
- [Decisions](DECISIONS.md): why the languages are the way they are
- [Changelog](CHANGELOG.md)

## Packages

| Package | Contents | npm |
| --- | --- | --- |
| [`@viewspec/cli`](packages/cli/README.md) | the `viewspec` command | [![@viewspec/cli on npm](https://img.shields.io/npm/v/%40viewspec%2Fcli?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/cli) |
| [`@viewspec/core`](packages/core/README.md) | parser, checks, and formatter | [![@viewspec/core on npm](https://img.shields.io/npm/v/%40viewspec%2Fcore?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/core) |
| [`@viewspec/renderer-svg`](packages/renderer-svg/README.md) | wireframes | [![@viewspec/renderer-svg on npm](https://img.shields.io/npm/v/%40viewspec%2Frenderer-svg?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/renderer-svg) |
| [`@viewspec/language-server`](packages/language-server/README.md) | help in editors | [![@viewspec/language-server on npm](https://img.shields.io/npm/v/%40viewspec%2Flanguage-server?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/language-server) |
| [`@viewspec/syntax-textmate`](grammars/textmate/README.md) | TextMate grammars | [![@viewspec/syntax-textmate on npm](https://img.shields.io/npm/v/%40viewspec%2Fsyntax-textmate?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/syntax-textmate) |

## Contributing

```bash
pnpm install
pnpm run check
```

Start with the [contributing guide](CONTRIBUTING.md) and the [AI contribution policy](docs/community/ai-contribution-policy.md). Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).

- A question, an idea, or a bug: [support](docs/community/support.md)
- A vulnerability: [security policy](docs/community/security.md)
- Who decides: [governance](docs/community/governance.md)

Much of the first version was written with Claude Code.

[MIT](LICENSE)
