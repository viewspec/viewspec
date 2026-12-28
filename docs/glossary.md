# Glossary

[한국어](ko/glossary.md)

| Term | Meaning |
| --- | --- |
| ViewSpec | The project: both languages and their tools. As a language name it means `.vsp` only |
| Layout document | A `.vl` file, written in ViewLayout. Describes what is visible |
| Spec document | A `.vsp` file, written in ViewSpec. Describes what happens |
| Pair | A spec document and the layout documents that have its file name |
| Element | One visible thing in a layout document, such as `Button` |
| Attribute | A word after an element that refines it, such as `gap=md` |
| Control | An element that holds a value the user enters, such as `Input` or `Switch` |
| Keyword | The first word of a line in a spec document, such as `action` |
| Label | The double-quoted text that connects a spec document to an element |
| Area | An `Overlay`, `Section`, `Tab`, `List`, or `Table` that `in` names by its text |
| Interaction | What the user does with an element, such as `is pressed` |
| Step | One line that says what happens, such as `open "Menu"` |
| Description | A step in free words, written after `do`, for the reader. Tools do not interpret it |
| Action | Steps with a name, for a form, for work that can fail, or for reuse |
| Sample | Text, row, or item in a layout document that stands for a real value |
| Wireframe | A picture generated from a layout document. Never edited |
| Draft | A spec document generated from a layout document as a starting point |
