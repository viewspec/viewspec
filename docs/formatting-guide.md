# Formatting guide

[한국어](ko/formatting-guide.md)

Formatting exists to improve readability without changing meaning.

## General rules

- Use LF line endings.
- Use UTF-8.
- Use two spaces per indentation level.
- Do not use tabs.
- Remove trailing whitespace.
- End files with one newline.
- Preserve declaration and child order.
- Do not alphabetically reorder fields, actions, or outcomes.

## Blank lines

Use blank lines to separate major top-level declarations.

Recommended:

```vsp
screen "Login"

uses "./login.vl"

form LoginForm @login
  ...

state
  ...

action login
  ...
```

## Line breaks

- One line holds one statement. There is no way to continue a statement on the next line.
- Long lines stay long. Let the editor wrap them on screen; the formatter does not break them.
- One blank line separates top-level declarations. `show` lines that follow each other stay together, and so do `disable` lines.
- Nested lines have no blank lines between them. Order and indentation carry the meaning.

`viewspec check` reports wrong indentation. `viewspec format --check` reports wrong line breaks, and `viewspec format --write` repairs them.

## Highlighting

| Colored apart | Why |
| --- | --- |
| Sentence words (`when`, `show`, `state`, `is pressed`) | They are the frame of the document |
| Steps (`open`, `update`, `do`) | A misspelled step turns into the color of a description |
| Double-quoted text | It is what the screen shows, in the same color as in `.vl` |
| Values and types | They are names the document declares |
| Descriptions, such as the words after `do` | They look like comments |

## Strings

Visible strings and paths always use double quotes.

```vl
Text "Welcome"
```

```vsp
uses "./login.vl"
message "Invalid email or password"
transition "Home"
```

## Automatic indentation

After a block-opening declaration, pressing Enter should indent by two spaces.

Examples of block-opening lines include:

### ViewLayout

- `View`
- `Stack ...`
- `Grid ...`
- `Layer`
- `Scroll ...`
- `Form`
- `Card`
- `List`
- `Section`, `Tabs`, `Tab`, `Table`, `Row`, `Overlay`
- `Select`, `Radio`

### ViewSpec

- `form ...`
- `field ...`
- `validation`
- `state`
- `shared ...`
- `action ...`
- `when ...`
- `input`
- `output`
- `success`
- `exception`
- named exception entries such as `unauthorized`

## Formatter constraints

The formatter may:

- normalize indentation,
- remove trailing whitespace,
- normalize blank lines,
- collapse several spaces between words into one (quoted text stays; a line with an unclosed quote is left as it is),
- preserve double quotes,
- keep consecutive `show` lines together, and consecutive `disable` lines.

A document with an indentation error is left unchanged, because the intended nesting is unknown.

The formatter must not:

- rename identifiers,
- alter strings,
- reorder declarations,
- add missing behavior,
- infer labels,
- merge or split actions,
- change layout semantics.
