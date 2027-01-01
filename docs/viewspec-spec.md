# ViewSpec specification

[한국어](ko/viewspec-spec.md)

## Two files, two roles

| | `.vl` | `.vsp` |
| --- | --- | --- |
| Question it answers | What is visible, and where | What changes, and why |
| What it holds | Elements, texts, order, placement, spacing, and how the space moves (`pin`, `follow`, `snap`, `peek`, `lines`) | Values, rules, data, what the user does, outcomes, failures |

To place something, ask: do you need to know a user action, a value, data, or a failure to say it? If so, it goes in the `.vsp`; if not, in the `.vl`. What only the size of the space and the scroll position decide belongs in the `.vl`.

A `.vsp` connects to its layouts only through the file name, the screen name, and visible texts. Writing a text again is a reference, not a copy, and a reference to a text that no layout of the screen has is an error. The target of a `transition` (another screen) and the text of a `message` are not references.

## Purpose

ViewSpec (`.vsp`) documents a view's inputs, client state, resources, actions, outcomes, and interaction rules independently of any platform or UI framework.

It complements ViewLayout and must not duplicate visual placement.

## Basic document

```vsp
screen "Login"
```

A `.vsp` describes the layouts that have its file name: `login.vsp` belongs to `login.vl` and to every `login.<name>.vl` in the same folder, such as `login.mobile.vl`. The file name of the screen is everything before the first dot. `<name>` is free and means nothing to the language; the implementation decides which layout is used when. No line names the paired files.

- Every layout has the same `screen` name as the `.vsp`.
- A text, field label, or target that the `.vsp` writes is in at least one layout. Missing from the others is not reported.
- A line applies in every layout that has the text it names, so a button that only one layout has is not a mistake.
- A `.vsp` with no layout, and a `.vsp` with a second dot in its name, are errors.

`viewspec check` prints each pair, and each `.vl` that has no `.vsp`.

## Naming rules

Use PascalCase for module/class/object-level concepts:

- form names,
- shared state names,
- resource names.

Use camelCase for member/method-level concepts:

- field names,
- state properties,
- actions,
- action inputs,
- action outputs,
- exception names.

## Forms and fields

```vsp
form LoginForm @login
  field email
    label "Email"
  field password
    label "Password"
    type password
```

`@login` links the form to the action named `login`.

A field identifier uses camelCase. The quoted label connects the field to the matching control in a paired `.vl` file: `Input`, `TextArea`, `Select`, `Radio`, `Checkbox`, `Switch`, `Slider`, or `Calendar`.

## Field types

Field types:

- `password`
- `number`
- `date`
- `datetime`
- `file`

`type` is optional. Without it, the field is text entry, or the element in the `.vl` decides the kind, as for a `Select` or a `Checkbox`. The values describe the kind of value, not a platform widget class. Write `type` only on a field whose control in the `.vl` is an `Input`; on another control it is an error.

## Validation

Validation uses nested rules and naming inspired by Zod while remaining platform independent.

```vsp
validation
  required
  email
  min 8
  max 100
  regex "[A-Z]"
  match password
```

Initial rules:

- `required`
- `email`
- `min`
- `max`
- `length`
- `regex`
- `url`
- `match`

Use `match`, not `sameAs`.

Programming languages read some patterns differently. `regex` therefore accepts sets such as `[0-9]`, but not `\d`, `\p{L}`, or `(?=`.

## State

`state` lists the values this screen uses. `shared` gives a name to values that more than one screen uses.

```vsp
state
  isSubmitting: boolean
  coupon: optional text
  selectedPayments: list of Payments

shared ProductFilterState
  keyword: text
```

A type is `text`, `number`, `boolean`, `date`, or a resource of the document. Write `optional` before it when the value can be missing, and `list of` when there can be several.

The implementation decides which state-management mechanism to use.

## Resources

A resource represents external or read-oriented data required by a view.

```vsp
resource Products
```

Resource declarations remain intentionally minimal in v0.1. HTTP methods, URLs, transport details, cache libraries, and DTO declarations are outside the current scope.

An action may invalidate a resource:

```vsp
action createProduct
  success
    invalidate Products
```

## What is shown

A `show` line connects a value to a paired `.vl` file, which contains only sample text.

```vsp
show goal in "350"
show "No results." when Payments is empty
show "Latest messages" when "Messages" is not at the end
show each item in Payments like the samples in "Payments"
```

- The first form says that the text is the current value. In a longer text only the part that stands for the value changes: `show step in "Step 1 of 3"` becomes "Step 2 of 3".
- The second form says when a text is there. The condition is `is empty`, `is not empty`, `is true`, or `is false`. A hidden `Text` is named like any other.
- The third form shows a text by how far a region is scrolled. It names an element of that region and ends in `is at the end`, `is not at the end`, `is at the start`, or `is not at the start`.
- The fourth form names a `Table` or a `List`. Its rows or items are samples; the real screen has one for each item.

## What cannot be used

A `disable` line says when an element is visible but cannot be used.

```vsp
disable "Submit answers" when allAnswered is false
show "Answer every question to submit." when allAnswered is false
```

- It names a `Button`, a `Link`, an input control, an `Option`, or a `Tab` by its text. A `Text` with the same words is not affected.
- The value is one of `state` or `shared`, or a `resource`, and the condition is `is empty`, `is not empty`, `is true`, or `is false`.
- While the value is so, the element stays visible and looks unusable, pressing it does nothing, and its `when` does not run. With several lines for a text, any one of them is enough; a line with [`in`](#which-one-in) wins over a wider one.
- When the button that submits a form is disabled, the form is not submitted another way either, such as with Enter.
- Typed text stays visible. The implementation decides whether the element takes the focus.

Tell the user why, with a `show` line as above, when the screen does not make it clear. `check` does not require it.

## Interactions

A `when` line names one or more elements by their text and lists below it what happens. It can also [start without the user](#without-the-user).

```vsp
when "Edit profile" is pressed
  open "Edit profile"

when "Previous" or "Next" is pressed
  update page
```

When several elements share a text, the line applies to each of them. Name the element to pick one kind: `when Section "Settings" is pressed` leaves a `Link "Settings"` alone. [`in`](#which-one-in) picks the ones in one area. An `Overlay` cannot be named as the element, because the user interacts with what is inside it. Separate labels as in `"A" or "B"`, or `"A", "B", or "C"`.

The interactions need no particular device:

| Interaction | Meaning |
| --- | --- |
| `is pressed` | The user activates it by touch, pointer, or key. |
| `changes` | The user changes the value it holds. |
| `is long-pressed` | The user presses it and holds. |
| `is secondary-pressed or long-pressed` | The user asks for more options, such as with a right click or by holding. |
| `is pointed at or pressed` | The pointer rests on it, or the user presses it where there is no pointer. |
| `is pointed at or focused` | The pointer or the keyboard focus rests on it. What this opens closes again when it leaves. |
| `is dragged` | The user moves it, by dragging or with keys. |
| `is scrolled down` | The user scrolls toward the end of the region it is in. |
| `is scrolled up` | The user scrolls toward the start of the region it is in. |
| `is scrolled to the end` | Its last item is reached by scrolling. |
| `is scrolled to the start` | Its first item is reached by scrolling. |
| `comes into view` | Scrolling makes it visible. |

`check` warns about each place of a button or link that no `when` line reaches. A text that submits a form of the document is not warned about.

`check` also warns about an `action`, a `resource`, or a `state` value that nothing uses. A form annotation or `run` uses an action. A value or a resource is used when it is named, as a whole word, by `show`, `disable`, `when … becomes`, `update` (its note included), `persist`, `invalidate`, or a `do` line, or by an `input` or `output` entry of an action. A resource is also used as the type of a `state` or `shared` value. `shared` values are never warned about, because another screen may use them. These names are reported only when the document has no error. Warnings do not make `check` fail.

### Without the user

A `when` line can also name the screen or a value.

```vsp
when the screen opens
  invalidate Trips

when isDriving becomes true
  close "Choose a destination"
```

| Line | Meaning |
| --- | --- |
| `the screen opens` | Moving to the screen shows it, for the first time or again. |
| `the screen closes` | Moving away leaves the screen. It may not run when the app is forced to end, so do not save anything there. |

Coming back from another screen opens it, and a system back action closes it. An `Overlay` on top, switching to another app, and the display turning off are neither.

`becomes` follows a value of `state` or `shared`, or a `resource`, and takes `true`, `false`, `empty`, or `not empty`. The line runs once at the change while the screen is open, and not when the value is already so as the screen opens. In `show` and `disable`, `is` means for as long as the value is so.

## Which one: `in`

A text can stand in several places, such as "Cancel" in two dialogs. After the text of a `when` or `disable` line, `in` narrows the line to what is inside an `Overlay`, `Section`, `Tab`, `List`, or `Table`, named by its text.

```vsp
when "Cancel" in "Delete order" is pressed
  close "Delete order"

when "Cancel" in "Edit order" is pressed
  close "Edit order"

disable "Cancel" in "Edit order" when isSaving is true
```

- `in` comes once, after the last text, and covers every text of the line: `"Cancel" or "Close" in "Edit order"`.
- Without `in`, a line applies to every place of its text.
- Where several lines reach one place, the narrower one applies: a line with `in` over one without, and an inner area over an outer one. `when` lines compete only with lines of the same interaction.
- A line without `in` is an error when, in one layout, two or more `Overlay`s have a place of its text that is left to it. A place is not left to it when another line covers it with `in`: a `when` line with the same interaction for a `when` line, a `disable` line for a `disable` line. The screen and one `Overlay` are not an error.
- The area, and the text inside it, must be in at least one layout.
- `in` is for `when` and `disable`. In `show goal in "350"`, `in` says where a value is shown.

## Steps

A step is one line under `when` or under the `success` of an action. It starts with `open`, `close`, `toggle`, `transition`, `update`, `persist`, `invalidate`, `run`, or `do`.

When no other step fits, start with `do` and say what happens in free words. It is a description for the reader:

```vsp
when "Copy payment ID" is pressed
  do copy the ID of the payment whose menu is open
  close "Actions"
```

A line that starts with any other word is an error. When the word looks like a misspelled step, such as `opne "Menu"`, fix the spelling. Otherwise, start the line with `do`. `check` suggests the fix. A text that a `do` line quotes must be in the layout; a missing one is also an error.

`update` takes an optional note: `update goal "10 more"`. The language has no formulas.

## Actions

An action gives steps a name. Write one for submitting a form, for work that can fail, or for steps that several `when` lines `run`. Other interactions need no action.

```vsp
action login
  input
    email
    password

  output
    accessToken
    refreshToken
    userId

  success
    persist accessToken
    persist refreshToken
    transition "Home"

  exception
    unauthorized
      message "Invalid email or password"
```

### Input

Lists data consumed by the action.

### Output

Lists data produced by the action.

### Success

Describes successful consequences.

It contains the steps that `when` can contain, except `run`.

`open`, `close`, and `toggle` name an `Overlay` or `Section` of a paired `.vl` file. `open` can also name a `Tab`; opening one hides the others, so a `Tab` is never closed by itself.

### Exception

Describes named failure outcomes.

```vsp
exception
  network
    message "Please check your connection"
```

An exception name uses camelCase. A user-visible message uses double quotes.

## Persistence

`persist` expresses intent only.

```vsp
persist accessToken
```

The target implementation determines whether the value belongs in cookies, local storage, secure storage, an operating-system keychain, a file, or another mechanism.

## Transitions

Use `transition` for movement to another view.

```vsp
transition "Home"
```

The term intentionally avoids web-specific routing or mobile-specific navigation terminology.

## Keywords

A keyword outside this list, or inside another parent, is an error. So is a name declared twice, or a second line of a keyword that describes one thing, such as `label` or `type`. Under `when` and `success`, this includes a line that starts with a word that is not a step, and `run` under `success`.

| Keyword | Inside | Followed by | Meaning |
| --- | --- | --- | --- |
| `screen` | top level | double-quoted text | Names the screen this document describes. |
| `form` | top level | `FormName @actionName` | Groups fields and names the action that submits them. |
| `state` | top level | - | Values used by this screen only. |
| `shared` | top level | PascalCase name | Values shared with other screens. |
| `resource` | top level | PascalCase name | External data the screen reads. |
| `show` | top level | `name in "Text"` | Connects a value to a text of the layout document, says when a text is there, or repeats the samples of a Table or List. |
| `disable` | top level | `"Text" when name is true` | Says when an element of the layout document is visible but cannot be used. |
| `when` | top level | `"Label" is pressed` | Lists what happens when the user interacts with the elements that have these labels, when the screen opens or closes, or when a value becomes true, false, empty, or not empty. Name the element, as in `when Link`, when different elements share a label. |
| `action` | top level | camelCase name | Steps with a name: for submitting a form, for work that can fail, or for reuse. |
| `field` | `form` | camelCase name | One value the form collects. |
| `label` | `field` | double-quoted text | The text of the matching control in the layout document. |
| `type` | `field` | `password`, `number`, `date`, `datetime`, `file` | A kind of value that the element in the layout document does not say. |
| `validation` | `field` | - | Rules the value must meet before the form is submitted. |
| `required` | `validation` | - | The value cannot be empty. |
| `email` | `validation` | - | The value must be an email address. |
| `url` | `validation` | - | The value must be a URL. |
| `min` | `validation` | number | Smallest number, or fewest characters for text. |
| `max` | `validation` | number | Largest number, or most characters for text. |
| `length` | `validation` | whole number | Exact number of characters. |
| `regex` | `validation` | double-quoted text | A pattern the value must contain. |
| `match` | `validation` | camelCase name | The value must equal another field of the form. |
| `input` | `action` | - | Values the action needs. |
| `output` | `action` | - | Values the action produces. |
| `success` | `action` | - | What happens when the action works. |
| `exception` | `action` | - | Named ways the action can fail. |
| `update` | `when`, `success` | `name "note"` | Changes a value; the note says how when it is not obvious. |
| `run` | `when` | camelCase name | Runs an action of this document. |
| `persist` | `when`, `success` | camelCase name | Keeps a value after the screen is closed. |
| `invalidate` | `when`, `success` | PascalCase name | Marks a resource as out of date. |
| `transition` | `when`, `success` | double-quoted text | Moves to another screen. |
| `open` | `when`, `success` | double-quoted text | Shows an Overlay, Section, or Tab of the layout document. |
| `close` | `when`, `success` | double-quoted text | Hides an Overlay or Section of the layout document. |
| `toggle` | `when`, `success` | double-quoted text | Shows an Overlay or Section when hidden, and hides it when shown. |
| `do` | `when`, `success` | free words | Says in free words what happens, when no other step fits. |
| `message` | an exception name | double-quoted text | The text shown to the user when this failure happens. |

## Excluded concepts

ViewSpec v0.1 intentionally excludes:

- model declarations,
- HTTP endpoint definitions,
- DTO schemas,
- framework-specific hooks, providers, contexts, controllers, or view models,
- visual layout,
- rendering code.
