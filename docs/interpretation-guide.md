# Interpretation guide

[한국어](ko/interpretation-guide.md)

This guide explains how a human or AI agent should read ViewLayout and ViewSpec documents.

## Step 1: Read the ViewLayout

Start with the `.vl` file and identify:

- the screen name,
- the optional summary,
- the root View,
- the nesting hierarchy,
- Stack directions,
- Grid dimensions,
- overlapping regions,
- scrolling regions,
- visible labels and text, and text with `label=hidden`.

Do not infer application state or behavior from the `.vl` file alone.

### A frame around screens

A frame that surrounds several screens, such as a header and a tab menu, is written once, as a screen of its own. The `summary` of each of its layouts says where the screen inside goes:

```vl
screen "Shell"
summary "The header and tab menu; the screen inside goes between them"
```

A screen shown inside it names the frame's screen in its `summary`, in every one of its layouts:

```vl
screen "Calendar"
summary "A month of days, shown inside the screen \"Shell\""
```

When a `summary` names a frame, read the files of that screen too, and build the frame once, around the screens inside it. `check` does not verify the name, so a renamed or missing frame is not reported.

## Step 2: Build the visual structure

Interpret layout primitives generically:

- `View`: screen boundary,
- `Stack column`: children arranged vertically,
- `Stack row`: children arranged horizontally,
- `Grid`: two-dimensional placement,
- `Layer`: overlapping elements,
- `Scroll`: scrollable content; what is beside it, or has a `pin` inside it, stays in place,
- `Overlay`: content above the screen that appears on demand.

Do not draw what `label=hidden` hides; give it to assistive technology. A hidden `Text` takes no space, except as a cell of a `Row`, which stays empty. The hidden name of another element says what it is; when text beside it says the same, you may leave the element out for assistive technology.

Spacing tokens such as `sm`, `md`, and `lg` are relative design intentions. Map them to the selected design system or UI library.

## Step 3: Read the paired ViewSpec

The spec has the file name of its layouts: `orders.vsp` belongs to `orders.vl` and `orders.mobile.vl`. A line applies in every layout that has the text it names.

Extract:

- forms,
- fields and validation,
- state,
- shared state,
- resources,
- actions,
- action outcomes.

## Step 4: Connect fields to visible UI

A ViewSpec field connects to a ViewLayout control, such as `Input` or `Select`, through its label.

```vl
Input "Email"
```

```vsp
field email
  label "Email"
```

The field identifier is an implementation-facing camelCase name. The label is the human-visible connection point.

## Step 5: Connect forms to actions

A form annotation links a form to an action.

```vsp
form LoginForm @login
```

This means submitting the form runs the `login` action. It does not prescribe a framework event-handler API.

A `when` line names any other element by its text and lists what happens.

```vsp
when "Edit profile" is pressed
  open "Edit profile"
```

`in "Area"` after the text narrows a `when` or `disable` line to what is inside that area. Where several lines reach one element, apply the narrowest.

`when the screen opens`, `when the screen closes`, and `when <value> becomes …` start without the user. Coming back to the screen opens it again; a dialog, an app switch, or the display turning off does not. A `becomes` line runs once at the change, not when the value is already so at opening.

## Step 6: Apply state and behavior

- `state` belongs to the current screen.
- `shared` state is accessible across multiple screens.
- `show` connects a value to a sample text, says when a text is there, or repeats the samples of a `Table` or `List`.
- While the condition of a `disable` line holds, the element stays visible and looks unusable, and pressing it does nothing. A disabled submit button also keeps the form from being submitted another way, such as with Enter.
- A `do` step says in free words what happens. Implement what it says. A step that starts with an unknown word is an error; start a description with `do`, or fix the misspelled step.
- An interaction such as `is pointed at or pressed` names what to use on a device without a pointer.
- `resource` represents external/read-oriented data.
- `persist` expresses storage intent.
- `transition` expresses view movement.
- `invalidate` marks external data as stale after an action.
- `open`, `close`, and `toggle` show and hide an `Overlay` or `Section`; `open` also switches to a `Tab`. An `Overlay` is hidden until something opens it.

## Step 7: Apply the selected target

The human selects:

- platform,
- framework,
- UI library,
- design system,
- state solution,
- data-fetching solution,
- persistence mechanism.

The agent must not override these decisions.

When no target decision is available, do not silently commit the project to a specific stack. Present assumptions or ask only when implementation cannot proceed safely.

## Step 8: Handle unspecified details

Use these defaults:

- prefer the simplest layout consistent with the document,
- use the selected UI library's defaults,
- do not add new fields, controls, actions, or transitions,
- do not invent complex visual styling,
- preserve the order written in `.vl`,
- preserve names and messages written in `.vsp`,
- record assumptions separately from the source documents.

## Derived diagrams

### SVG

Use `.vl` to generate a wireframe-like screen diagram.
Use `.vsp` to generate an interaction/relationship diagram.
A combined SVG may annotate controls with actions and outcomes.

### ASCII

Generate a compact Markdown-compatible preview. ASCII output favors readability over pixel accuracy and may simplify Grid, Layer, and responsive behavior.
