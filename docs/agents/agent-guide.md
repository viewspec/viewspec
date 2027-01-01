# Agent Guide

[한국어](../ko/agents/agent-guide.md)

This guide is for coding agents that receive ViewLayout (`.vl`) and ViewSpec (`.vsp`) files as UI instructions.

ViewSpec exists because natural language is often too loose for describing UI structure. The DSLs provide a small, explicit contract that an agent can inspect before writing implementation code.

To write the files as well, install the [ViewSpec skill](../../skills/viewspec/SKILL.md).

## Contract

- `.vl` and `.vsp` files are the source of truth.
- ASCII and SVG outputs are human preview artifacts, not canonical sources.
- The human chooses the target platform, framework, UI library, and application architecture.
- Agents must not introduce framework-specific concepts back into `.vl` or `.vsp`.

## Reading Order

1. Read the `.vl` file first. A frame around screens, such as a header and a tab menu, is a screen of its own: when a `summary` says the screen is shown inside another one, such as `shown inside the screen \"Shell\"`, read that screen's files too, and build the frame once, around the screens inside it. `check` does not verify the name.
2. Build the visible hierarchy from indentation.
3. Identify visible text, fields, actions, grouping, spacing, and scrolling.
4. Read the paired `.vsp` file.
5. Connect `.vsp` fields to `.vl` inputs by matching field labels to visible text.
6. Connect form annotations such as `form LoginForm @login` to their actions, and `when "Edit" is pressed` to the element with that text.
7. Apply state, `show` and `disable` lines, validation, resources, actions, exceptions, persistence, invalidation, and transitions.
8. Generate code only for the target technology selected by the human.

## Implementation Rules

- Preserve the visual hierarchy from `.vl` unless the target platform requires a small adaptation.
- Preserve `.vsp` behavior without adding hidden flows.
- Do not infer API URLs, HTTP methods, cache libraries, storage APIs, or routing libraries from the DSL.
- Treat `resource` as a data dependency, not an API client specification.
- Treat `persist` as intent to save data, not as a specific storage mechanism.
- Treat `transition` as screen movement, not as a specific router API.
- Report unavoidable assumptions before or with the generated implementation.

## Validation Before Coding

Before writing implementation code, an agent should check:

- both files refer to the same `screen`,
- every layout with the file name of the `.vsp` is read, such as `orders.vl` and `orders.mobile.vl` for `orders.vsp`,
- every `.vsp` form field has a visible label in at least one layout,
- every form annotation and `run` points to an existing action,
- every `when` label and `open`, `close`, or `toggle` target exists in at least one layout,
- every invalidated resource exists,
- validation rules are supported by the language specification,
- no framework-specific terms appear in source documents.

## Output Expectations

When generating implementation code, include:

- the selected platform and framework,
- assumptions made during interpretation,
- unresolved mismatches between `.vl` and `.vsp`,
- tests or manual verification steps appropriate for the target project.

Do not modify `.vl` or `.vsp` to match generated code unless the human explicitly asks for a source document update.
