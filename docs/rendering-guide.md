# Rendering guide

[한국어](ko/rendering-guide.md)

## Principle

`.vl` and `.vsp` are canonical source documents. SVG and ASCII are derived previews.

## SVG output

### ViewLayout SVG

Represent a screen as a neutral wireframe. `@viewspec/renderer-svg` draws it, and `viewspec preview` shows it in a browser.

- `View` is the outer frame, labelled with the screen name.
- `Stack`, `Grid`, `Layer`, and `Scroll` place their children and draw no border of their own; `Scroll` adds a scroll bar.
- `Card` has a solid border, and `Section` a dotted one with its title. A `Section` is drawn open.
- Controls look like their neutral shape: an outlined field, a box, a circle, a switch.
- `Icon` shows its first letter, and `Image` a crossed frame with its text.
- `Overlay` and every `Tab` after the first are hidden at first, so they are drawn below the screen in a dashed frame that names them.
- Text marked `label=hidden` is not drawn. On an element it is the name for assistive technology. A hidden `Text` takes no space either, except as a cell of a `Row`, which stays empty.
- With `reading=rtl`, rows and alignment are mirrored.
- `height=full` does not change the drawing, because a wireframe is as tall as its content. A `Scroll` with another height cuts off what does not fit, and with `follow=end` it shows the end.
- An element with a `pin` has a thick line on the sides it stays at. Inside a `Layer`, `Input`, `TextArea`, or `Scroll` with `peek` it is drawn at its place instead. When a `Scroll` is cut off, only the pins directly inside it are kept in view.
- An `Overlay` with `width=anchor` is drawn as wide as the `Input`, `TextArea`, or `Select` when the document has only one of them and it is outside that `Overlay`. Otherwise it has a fixed width, because the document does not say what opens it.

SVG rendering should avoid making product-specific aesthetic choices. It is a structural preview, not a polished UI mockup.

### ViewSpec SVG

Represent relationships rather than screen placement.

Suggested nodes:

- forms,
- state and shared state,
- resources,
- actions,
- success outcomes,
- exception outcomes.

Suggested edges:

- form annotation to action,
- action input references,
- action output references,
- action to persistence,
- action to transition,
- action to invalidated resource.

## ASCII output

ASCII output is intended for Markdown code blocks, pull requests, issues, and design notes.

Example:

```text
┌────────────────────────────┐
│        Welcome Back        │
│                            │
│      [ Email          ]    │
│      [ Password       ]    │
│      [     Login      ]    │
│                            │
│      Forgot Password?      │
│      Create Account        │
└────────────────────────────┘
```

ASCII output may simplify exact spacing and responsive behavior.

## Combined rendering

A combined preview may show the ViewLayout wireframe with annotations such as:

```text
[ Login ]  ── action: login
```

Detailed action flows should remain in a separate relationship diagram to avoid cluttering the wireframe.
