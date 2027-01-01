# AGENTS.md

## Purpose

This repository defines ViewLayout (`.vl`) and ViewSpec (`.vsp`), two platform-independent UI documentation formats.

An agent working in this repository must treat `.vl` and `.vsp` files as design documents rather than executable source code.

The agent's job is to interpret the documents, preserve their intent, and implement or visualize them using the platform, framework, and UI library selected by the human.

Never select a target platform, framework, architecture, or UI library without explicit user direction or existing repository context.

## Core distinction

| | `.vl` | `.vsp` |
| --- | --- | --- |
| Question it answers | What is visible, and where | What changes, and why |
| What it holds | Elements, texts, order, placement, spacing, and how the space moves (`pin`, `follow`, `snap`, `peek`, `lines`) | Values, rules, data, what the user does, outcomes, failures |

To place something, ask: do you need to know a user action, a value, data, or a failure to say it? If so, it goes in the `.vsp`; if not, in the `.vl`. What only the size of the space and the scroll position decide belongs in the `.vl`.

A `.vsp` connects to its layouts only through the file name, the screen name, and visible texts. Writing a text again is a reference, not a copy, and a reference to a text that no layout of the screen has is an error. The target of a `transition` (another screen) and the text of a `message` are not references.

### ViewLayout (`.vl`)

Describes only visible UI structure and placement:

- visible elements,
- hierarchy,
- one-dimensional and two-dimensional layout,
- overlap,
- scrolling,
- alignment,
- spacing,
- visible text, and text with `label=hidden`.

It must not contain:

- state,
- event handlers,
- API calls,
- variable references,
- validation,
- persistence,
- exceptions,
- framework-specific components.

### ViewSpec (`.vsp`)

Describes behavior and interaction intent:

- forms and fields,
- field validation,
- state of the screen and state shared with other screens,
- external resources,
- actions,
- action inputs and outputs,
- success behavior,
- exception behavior,
- persistence,
- resource invalidation,
- transitions between views.

It must not describe visual placement.

## Interpretation order

When both files exist:

1. Read the `.vl` file first.
2. Build a mental model of the visible hierarchy and layout.
3. Read the `.vsp` file with the same file name: `orders.vsp` belongs to `orders.vl` and every `orders.<name>.vl`.
4. Connect `.vsp` fields to `.vl` elements through visible labels.
5. Connect a form annotation such as `@login` to the action named `login`, and a `when` line to the elements with its labels.
6. Apply state, `show` and `disable` lines, and action behavior without altering the layout unless necessary.
7. Use the target platform, framework, and UI library specified by the human.
8. Record any unavoidable assumptions.

## Platform independence

Do not introduce framework-specific language into `.vl` or `.vsp` files.

Avoid terms such as:

- React hook,
- Context API,
- Provider,
- Redux,
- Zustand,
- TanStack Query,
- ViewModel,
- Widget,
- DOM,
- `div`,
- CSS class,
- SwiftUI EnvironmentObject,
- Flutter Provider.

Translate generic concepts only at implementation time.

Examples:

- `Stack column` may become CSS flex column, a React Native vertical View, a Flutter Column, a SwiftUI VStack, or a TUI vertical layout.
- `shared ProductFilterState` may become any suitable shared-state mechanism chosen for the target.
- `persist accessToken` must be mapped to a storage mechanism appropriate for the target and security requirements.

## ViewLayout rules

- File extension: `.vl`
- `screen` is required.
- `summary` is optional.
- `View` is the single top-level visual root.
- Indentation defines parent-child hierarchy.
- Use two spaces per indentation level.
- Tabs are not allowed.
- User-visible strings must use double quotes.
- Do not infer invisible state names from visible labels.
- Use only the elements and attributes listed in `docs/viewlayout-spec.md`; anything else is an error.
- `Overlay` describes on-demand content such as dialogs, menus, and tooltips. It is a direct child of `View`.
- Keep the document concise enough to function as a wireframe.

## ViewSpec rules

- File extension: `.vsp`
- `screen` is required.
- A `.vsp` belongs to the layouts that have its file name: `orders.vsp` to `orders.vl` and every `orders.<name>.vl` in the same folder. No line names them, and a line applies in every layout that has the text it names.
- Module/class/object-level identifiers use PascalCase.
- Field, state property, action, output, and exception identifiers use camelCase.
- `form FormName @actionName` links a form to an action.
- Fields use camelCase identifiers and a quoted `label`.
- `type` takes only `password`, `number`, `date`, `datetime`, or `file`; leave it out otherwise.
- Validation uses nested rules inspired by Zod naming.
- Use `match`, not `sameAs`.
- `state` lists the values of the screen; `shared` names values used by several screens. Types are words: `text`, `list of text`, `optional number`.
- `show` connects a value to a sample text, says when a text is there, or repeats the samples of a `Table` or `List`.
- `disable "Label" when <value> is true|false|empty|not empty` says when an element is visible but cannot be used: a `Button`, `Link`, input control, `Option`, or `Tab`. A disabled submit button also blocks submitting with Enter.
- `resource ResourceName` represents external/read-oriented data and remains intentionally minimal.
- Resource invalidation belongs in an action's outcome, not inside the resource declaration.
- `transition` is preferred over platform-specific navigation terminology.
- `when "Label" is pressed` lists what happens on an interaction outside a form submission. Use only the interactions in `docs/viewspec-spec.md`.
- `in "Area"` after the text of a `when` or `disable` line narrows it to what is inside an `Overlay`, `Section`, `Tab`, `List`, or `Table`. A line without it is an error when two or more `Overlay`s are left to it.
- `when the screen opens`, `when the screen closes`, and `when <value> becomes true|false|empty|not empty` list what starts without the user. A `becomes` line runs at the change, not when the value is already so at opening. Closing may not run, so nothing is saved there.
- A step in free words starts with `do`. Keep it one short sentence. A step that starts with any other unknown word is an error: fix the spelling, or start the line with `do`.
- Write an `action` only for a form, for work that can fail, or for reuse with `run`.
- `open`, `close`, and `toggle` name an `Overlay` or `Section` of a paired `.vl` file; `open` can also name a `Tab`.
- `exception` describes named failure outcomes and user-facing messages.

## Rendering rules

Derived outputs currently target:

- SVG wireframes and relationship diagrams,
- Markdown-compatible ASCII diagrams.

`.vl` should primarily produce a wireframe.
`.vsp` should primarily produce an interaction or relationship diagram.
A combined rendering may annotate visual elements with linked actions and outcomes.

Derived output must never replace the source `.vl` or `.vsp` documents.
