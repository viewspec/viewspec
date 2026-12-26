# shadcn/ui examples

Every component on the [shadcn/ui components page](https://ui.shadcn.com/docs/components) (66) and every card on its [home page](https://ui.shadcn.com/) (16), written as a layout document and a spec document.

They show how to describe a familiar component. Writing them decided which words the language has. See ADR-026 and ADR-032 in [DECISIONS.md](../../DECISIONS.md).

[inventory.json](inventory.json) lists all of them, with the source revision they were written from. A test fails when a listed document is missing, invalid, or unlisted.

## How they were written

- Visible text is the text of the original demo.
- Style variants, colors, and current state (checked, disabled, selected) are left out. The language leaves them to the design system and the running application.
- Controls that do nothing in the original demo have no `when` line. That includes links to `#`. `check` warns about them.
- A control that holds a value without a form has state and a `when … changes` line. A group of fields with a button is a form, even when the demo ignores the submission.
- Data that the demo writes into its source, such as invoices, is a resource.
- Content that appears in only one situation is listed with the rest: "No results found." in Command, "No results." in Data Table, "No items found." in Combobox, and the empty chat in Message Scroller. Where the content comes from a resource, a `show` line says when it is visible.
- A name that is only read aloud has `label=hidden`.
- The Checkbox page repeats the same label. Fields are connected by label, so two of them have ", with details" added.
- Two controls of Sidebar have clearer names than the demo gives them: "Switch team", which has no name there, and "More project actions", which is only "More", like the item below them.
- Toast is deprecated upstream; its page points to Sonner, so `toast` follows the Sonner demo.
- The chat card on the home page is the Message Scroller demo, so both use the same document. The home page hides its last line, "Demo is read only."

## What the language does not say

These details of the original demos are left out, because the language has no word for them:

- Sidebar shrinks to a strip of icons. The document hides it instead.
- Questionnaire shows one question at a time. The document records the current question, not which section that is. It also accepts either a choice or free text for the first question; the document makes both optional.
- Select shows the heading "Fruits" inside its list. The document uses it as the name of the control.
- Input hides what is typed, like a password. Only a field of a form has a type.
- Contribution History and Power Usage have labels along the axes of their charts.
- Code Block shows "Copied" for two seconds after copying.
- Questionnaire gives every answer a letter key, and an open menu of Menubar follows the pointer to the next menu name.
- Typography has a link in the middle of a sentence, and Code Block has line numbers and colors.

## License

The text comes from shadcn/ui, copyright (c) 2023 shadcn, under the [MIT License](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md).
