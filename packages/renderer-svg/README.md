<img src="https://raw.githubusercontent.com/viewspec/viewspec/main/docs/images/logo.png" alt="" width="72">

# @viewspec/renderer-svg

Draws ViewLayout (`.vl`) documents as neutral SVG wireframes.

```ts
import { parseViewLayout } from "@viewspec/core";
import { renderWireframe } from "@viewspec/renderer-svg";

const svg = renderWireframe(parseViewLayout(source));
```

`renderWireframe` throws when the document has diagnostics. Text widths are estimated, because the font is chosen by the viewer.

The output is derived and must not become the canonical editable source. See the [rendering guide](https://github.com/viewspec/viewspec/blob/main/docs/rendering-guide.md).
