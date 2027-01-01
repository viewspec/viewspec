# Why ViewSpec

[한국어](ko/why.md)

## The problem

Some everyday things take a paragraph to explain to an AI: _"Keep the send button at the bottom right inside the field. The field grows with the text, but only up to six lines, and then it scrolls…"_ What stays, grows, scrolls, or fails takes long sentences that are easy to misread.

In ViewSpec, you write each one as a word or a line, such as `pin=bottom-right` or `lines=1-6`. Then you review it, let an AI coding agent build from it, and use it again.

## Principles

- **The two files are the source.** Wireframes and platform code are made from `.vl` and `.vsp`. To change what a screen shows or does, change the two files first, not only what is made from them. ([ADR-001](../DECISIONS.md#adr-001-keep-vl-and-vsp-as-the-source-of-truth))
- **What you see is apart from what happens.** `.vl` says what is visible and where. `.vsp` says what changes and why. If saying something needs a user action, a value, data, or a failure, it goes in the `.vsp`. ([ADR-002](../DECISIONS.md#adr-002-split-visual-layout-from-behavior), [ADR-037](../DECISIONS.md#adr-037-let-each-file-say-one-thing-and-check-what-joins-them))
- **No platform.** The files name no framework or UI library. You choose those when you build, and an agent must not choose a target on its own. ([ADR-003](../DECISIONS.md#adr-003-stay-platform-and-framework-independent))
- **A document, not a program.** ViewSpec is not a programming language, a UI runtime, a code generator, or a design system. ([What ViewSpec is not](../README.md#what-viewspec-is-not))
- **Only defined words, and few new ones.** A word outside the language is an error. A new element is added only when the existing ones cannot describe its shape. In a `.vsp`, a step that has no word starts with `do`, followed by your own words. ([ADR-026](../DECISIONS.md#adr-026-define-the-vocabulary-once-and-reject-everything-outside-it), [ADR-036](../DECISIONS.md#adr-036-reject-steps-that-start-with-an-unknown-word))

## When to use it

- A screen has things that are hard to say in words or to show in a picture: what stays in place or scrolls, rules, states, data, and failures.
- You want to review a screen before it is built.
- The same screen goes to more than one platform: web, mobile, desktop, or terminal.

It works together with Figma and JSDoc. Figma shows how a screen looks, JSDoc describes code that already exists, and ViewSpec says what goes where and how it behaves.

## When you do not need it

- The screen is simple. Explaining it to the AI in words is enough.
- You want a code generator. You or your agent build the screen with your own framework.
- You want to set colors, exact sizes, or components. Those belong to the project that builds the screen.
