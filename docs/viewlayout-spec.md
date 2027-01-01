# ViewLayout specification

[한국어](ko/viewlayout-spec.md)

## Two files, two roles

| | `.vl` | `.vsp` |
| --- | --- | --- |
| Question it answers | What is visible, and where | What changes, and why |
| What it holds | Elements, texts, order, placement, spacing, and how the space moves (`pin`, `follow`, `snap`, `peek`, `lines`) | Values, rules, data, what the user does, outcomes, failures |

To place something, ask: do you need to know a user action, a value, data, or a failure to say it? If so, it goes in the `.vsp`; if not, in the `.vl`. What only the size of the space and the scroll position decide belongs in the `.vl`.

A `.vsp` connects to its layouts only through the file name, the screen name, and visible texts. Writing a text again is a reference, not a copy, and a reference to a text that no layout of the screen has is an error. The target of a `transition` (another screen) and the text of a `message` are not references.

## Purpose

ViewLayout (`.vl`) is a compact, platform-independent notation for describing visible UI structure and placement.

A `.vl` file should let a person form a rough mental image of a screen without reading implementation code or interpreting a long natural-language description.

## Document structure

```vl
screen "Screen Name"

summary "Optional description"

View
  ...
```

`screen` is required. `summary` is optional. A file must contain one `View` root.

## Indentation

- Two spaces per nesting level.
- Tabs are prohibited.
- Indentation expresses containment.
- Empty lines are allowed and do not change hierarchy.

## Strings

All user-visible content uses double quotes.

```vl
Text "Welcome"
Button "Continue"
Input "Email"
```

Unquoted visible content is invalid. Write a double quote inside a string as `\"`. Every other backslash is kept as written, so a string cannot end with one. Only `Text` can be empty, as in an empty table cell.

## Elements

An element is written as its name, then its direction or text, then its attributes.

```vl
Stack row gap=md
  Input "Email" placeholder="name@example.com"
  Button "Send" label=hidden
    Icon "arrow-up"
```

These are abstract UI concepts, not framework-specific components. An element outside this list, or inside a parent that cannot contain it, is an error.

| Element | Meaning | Text | Can contain | Attributes |
| --- | --- | --- | --- | --- |
| `View` | The whole screen. Every document has exactly one. | - | any element, `Overlay` | `reading` |
| `Stack column\|row` | Places children one after another in a column or a row. | - | any element | `start`, `center`, `end`, `between`, `around`, `gap`, `padding`, `width`, `height`, `pin` |
| `Grid` | Places children in equal columns, wrapping to new rows. | - | any element | `columns`, `gap`, `padding`, `width`, `height`, `pin` |
| `Layer` | Draws children on top of each other; the last one is in front. | - | any element | `width`, `height`, `pin` |
| `Scroll vertical\|horizontal` | A region that scrolls when its content does not fit. | - | any element | `width`, `height`, `follow`, `snap`, `peek`, `pin` |
| `Form` | Groups controls that are submitted together. | - | any element | `width`, `pin` |
| `Card` | A bordered block of related content. | - | any element | `width`, `height`, `pin` |
| `List` | Repeated items; each direct child is one item. The text is its title. | optional | any element | `label`, `width`, `pin` |
| `Section` | A titled part of the screen that can be shown or hidden in place. | required | any element | `label`, `width`, `pin` |
| `Tabs` | Shows one of several panels at a time. | - | `Tab` | `width`, `pin` |
| `Tab` | One panel of Tabs; the text is its label. | required | any element | - |
| `Table` | Rows and columns of data; the text is its caption. | required | `Row` | `label`, `width`, `pin` |
| `Row` | One table row; each direct child is one cell. | - | any element | `header`, `pin` |
| `Overlay` | Content above the screen that appears on demand: dialog, sheet, menu, tooltip. | required | any element | `placement`, `label`, `width` |
| `Text` | Text; with `label=hidden` it is not drawn and only assistive technology reads it. | required | - | `label`, `size`, `width`, `lines`, `pin` |
| `Icon` | A small picture; the text names what it shows. | required | - | `pin` |
| `Image` | A picture; the text describes it. | required | - | `shape`, `ratio`, `width`, `height`, `pin` |
| `Badge` | A short label in a small outline: status, count, or keyboard key. | required | - | `pin` |
| `Divider` | A line between content, with optional text on it. | optional | - | `label`, `pin` |
| `Skeleton` | An empty shape shown where content is still loading. | - | - | `shape`, `width`, `height`, `pin` |
| `Button` | Something the user presses to act. | required | `Text`, `Icon`, `Image`, `Badge` | `label`, `width`, `pin` |
| `Link` | Text the user presses to go somewhere. | required | `Text`, `Icon`, `Image`, `Badge` | `label`, `width`, `pin` |
| `Input` | One line of text entry. | required | `Button`, `Text`, `Icon`, `Image`, `Badge` | `label`, `placeholder`, `slots`, `width`, `pin` |
| `TextArea` | Several lines of text entry. | required | `Button`, `Text`, `Icon`, `Image`, `Badge` | `label`, `placeholder`, `lines`, `width`, `pin` |
| `Select` | Picks from a list that opens on demand. | required | `Option` | `label`, `placeholder`, `width`, `pin` |
| `Radio` | Picks exactly one of the visible options. | required | `Option` | `label`, `width`, `pin` |
| `Option` | One choice of a Select or Radio. | required | `Text`, `Icon`, `Image`, `Badge` | `label` |
| `Checkbox` | A box that is checked or not. | required | - | `label`, `width`, `pin` |
| `Switch` | Turns one setting on or off at once. | required | - | `label`, `width`, `pin` |
| `Slider` | Picks a number by dragging along a line. | required | - | `label`, `value`, `width`, `pin` |
| `Calendar` | A month from which the user picks dates. | required | - | `label`, `pin` |
| `Progress` | Shows how much work is done. | required | - | `label`, `value`, `width`, `pin` |
| `Chart` | A drawing of data; the text names it. | required | - | `label`, `kind`, `width`, `height`, `pin` |

"Any element" excludes `View`, `Overlay`, `Tab`, `Row`, and `Option`, which have one fixed place.

`Grid` columns are not equivalent to `Stack` direction. A Stack is one-dimensional; a Grid is two-dimensional.

`Overlay`, `Section`, and `Tab` can be hidden at first. The layout always describes their full content; the paired `.vsp` file says what shows and hides them.

## Attributes

An attribute outside this list, on an element that does not take it, or with another value is an error. The meaning is relative; the selected design system decides exact sizes.

| Attribute | Value | Meaning |
| --- | --- | --- |
| `start` | no value | Places the content at the reading-start side. |
| `center` | no value | Places the content in the horizontal center. |
| `end` | no value | Places the content at the reading-end side. |
| `between` | no value | Spreads the children so the first and last touch the edges. |
| `around` | no value | Spreads the children with equal space around each one. |
| `gap` | `none`, `sm`, `md`, `lg` | Space between children. |
| `padding` | `none`, `sm`, `md`, `lg` | Space between the edge and the content. |
| `width` | `sm`, `md`, `lg`, `full`, `anchor` | Relative width; `full` takes all remaining space. On an Overlay, `anchor` is the width of the element that opened it. |
| `height` | `sm`, `md`, `lg`, `full` | `full` takes all available height. A Scroll with `sm`, `md`, or `lg` grows to that relative height, and then its content scrolls. |
| `columns` | 1–12 | Number of equal columns. |
| `size` | `sm`, `md`, `lg`, `xl` | Text size relative to body text (`md`). |
| `label` | `hidden` | `hidden` does not draw the quoted text and keeps it for assistive technology. |
| `placeholder` | double-quoted text | Example text shown while the control is empty. |
| `slots` | 1–12 | Number of single-character boxes, for one-time codes. |
| `value` | 0–100 | Filled share in percent; a Progress without it is still working. |
| `kind` | `bar`, `line`, `area`, `pie` | Chart shape; `bar` when omitted. |
| `shape` | `circle` | `circle` for avatars and other round media. |
| `ratio` | `16:9` | Width to height, such as `16:9`. |
| `placement` | `center`, `top`, `right`, `bottom`, `left`, `corner`, `anchor` | `anchor` appears next to the element that opened it; `center` when omitted. |
| `reading` | `ltr`, `rtl` | Reading direction of the screen; `ltr` when omitted. |
| `header` | no value | Marks a table row that names the columns. |
| `pin` | `top`, `right`, `bottom`, `left`, `top-left`, `top-right`, `bottom-left`, `bottom-right` | Stays at this side while other content moves: of the closest Scroll in that direction, or of the Layer, Input, TextArea, or screen it is in. |
| `lines` | `3`, `1-6` | Most lines of a Text, which then ends in `…`. A TextArea with `3` is always three lines tall; with `1-6` it grows from one line to six. Then its text scrolls. |
| `follow` | `end` | `end` keeps new content in view, until the user scrolls away from the end. |
| `snap` | no value | Scrolling stops at the start of an item, never between two. |
| `peek` | no value | Shows a part of the next item at the edge. |

## Hidden text

A `Text` with `label=hidden` is not drawn. Assistive technology, such as a screen reader, reads it.

```vl
Text "3 results" label=hidden
```

- `label=hidden` on another element keeps its name undrawn, and that name says what the element is. When text beside it says the same, an implementation may leave the element out for assistive technology.
- A `show` line says when a text is there, not that it is read out. Write an announcement as a `do` step of the `.vsp`.

## Scrolling and pinning

A `Scroll` moves everything inside it. What stands beside it in the same parent stays, so a drawer whose buttons are always visible needs nothing else:

```vl
Overlay "Edit filters" placement=bottom
  Scroll vertical height=full
    Checkbox "In stock"
  Button "Apply" width=full
```

`pin` keeps an element inside the moving part in place:

```vl
Scroll vertical height=md follow=end
  List "Messages"
    Text "Hello"
  Button "Latest messages" pin=bottom
```

- `pin` names the sides of the screen. They do not change with the reading direction.
- A pinned element stays only while its parent is visible. The title of a group therefore leaves with its group.
- `pin=top` on a `Row` keeps the row. `pin=left` or `pin=right` on a cell of the header row keeps its whole column.
- `top` and `bottom` belong to a `Scroll vertical`, `left` and `right` to a `Scroll horizontal`. A table that moves both ways is inside one of each.
- An element inside an `Input` or `TextArea` needs a `pin`, except a hidden `Text`. Typed text never runs under a pinned element.

```vl
TextArea "Message" lines=1-6
  Button "Send" pin=bottom-right
```

An `Overlay` with `width=anchor` also needs `placement=anchor`.

## Semantic names

Names such as `Header`, `GNB`, `LNB`, `TopBar`, or `Footer` are not reserved layout primitives.

The language avoids imposing web-specific semantics. When such concepts are needed, express their visible structure using the generic primitives, or use an explicitly documented abstract block only after the vocabulary is standardized.

## Allowed content

ViewLayout may describe:

- visual hierarchy,
- alignment,
- spacing,
- grouping,
- scroll direction,
- overlap,
- content that appears on demand,
- visible labels and text, and text with `label=hidden`.

## Forbidden content

ViewLayout must not contain:

- state identifiers,
- variable references,
- event names,
- API references,
- validation rules,
- exception behavior,
- persistence instructions,
- framework-specific implementation details.

Invalid examples:

```vl
Input email
Button onClick=login
Text user.name
```

Valid equivalents:

```vl
Input "Email"
Button "Login"
Text "User name"
```
