<img src="https://raw.githubusercontent.com/viewspec/viewspec/main/docs/images/logo.png" alt="" width="72">

# @viewspec/language-server

Completion, diagnostics, quick fixes, hover, and formatting for ViewLayout (`.vl`) and ViewSpec (`.vsp`), over the Language Server Protocol.

Install `@viewspec/cli` and let the editor run:

```bash
viewspec lsp
```

The server reads and writes the protocol on standard input and output. Register it for the language ids `viewlayout` (`.vl`) and `viewspec` (`.vsp`).

An extension that bundles the server can start it directly:

```ts
import { startLanguageServer } from "@viewspec/language-server";

startLanguageServer();
```

The language rules live in `@viewspec/core`; this package only translates them for editors.
