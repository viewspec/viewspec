import { quote } from "./document.js";

export interface LayoutTemplate {
  name: string;
  summary: string;
  /** Writes the layout document of a screen with this name. */
  write: (screen: string) => string;
}

function defineTemplate(name: string, summary: string, body: string): LayoutTemplate {
  return {
    name,
    summary,
    write: (screen) => `screen ${quote(screen)}\n\nView\n${body}\n`,
  };
}

/** Starting points for a new layout document; the first one is the default. */
export const layoutTemplates: readonly LayoutTemplate[] = [
  defineTemplate(
    "blank",
    "A title in a column.",
    `  Stack column gap=md
    Text "Title" size=xl`,
  ),
  defineTemplate(
    "form",
    "Fields that are submitted together.",
    `  Stack column gap=md
    Text "Title" size=xl
    Form
      Input "Email" placeholder="name@example.com"
      Input "Password"
      Button "Continue" width=full
    Link "Need help?"`,
  ),
  defineTemplate(
    "list",
    "A searchable table with a button that adds a row.",
    `  Stack column gap=md
    Stack row between
      Text "Title" size=xl
      Button "Add item"
    Input "Search" label=hidden placeholder="Search"
    Table "Items" label=hidden
      Row header
        Text "Name"
        Text "Status"
      Row
        Text "First item"
        Badge "Active"`,
  ),
  defineTemplate(
    "dialog",
    "A button that opens a dialog with a form.",
    `  Button "Edit"
  Overlay "Edit item" placement=center
    Form
      Input "Name"
      Stack row end gap=sm
        Button "Cancel"
        Button "Save"`,
  ),
];

/** Turns a file name such as `product-list` into a screen name such as `Product List`. */
export function toScreenName(fileName: string): string {
  const words = fileName.split(/[-_.\s]+/).filter((word) => word !== "");
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ") || "Screen";
}
