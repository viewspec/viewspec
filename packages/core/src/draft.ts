import { quote, type ParseResult, type SyntaxNode } from "./document.js";
import { controlElements } from "./language.js";
import { findSubmit, labelOf, readAttribute, walkOutsideForms } from "./layout.js";

const fieldTypes: Readonly<Record<string, string>> = {
  TextArea: "textarea",
  Select: "select",
  Radio: "radio",
  Checkbox: "checkbox",
  Switch: "checkbox",
  Slider: "number",
  Calendar: "date",
};

const passwordPattern = /password|비밀번호/i;
const emailPattern = /e-?mail|이메일/i;

/**
 * Writes a first spec document for a layout document: a form and its action for
 * every Form, and a `when` line for every button and link that submits none.
 * `uses` is the relative path of the layout, such as `./login.vl`.
 *
 * Names come from the English words of a label, and are numbered when a label
 * has none.
 */
export function draftViewSpec(layout: ParseResult, uses: string): string {
  const nameForm = createNamer("Form");
  const nameAction = createNamer("action");
  const forms: string[] = [];
  const interactions: string[] = [];
  const actions: string[] = [];
  const handled = new Set<string>();

  draftNodes(layout.nodes);

  return `${[
    `screen ${quote(layout.screen ?? "Screen")}`,
    `uses ${quote(uses)}`,
    ...forms,
    ...interactions,
    ...actions,
  ].join("\n\n")}\n`;

  function draftNodes(nodes: readonly SyntaxNode[], submit?: string): void {
    walkOutsideForms(nodes, (node) => {
      if (node.keyword === "Form") {
        draftForm(node);
      } else if (submit === undefined || labelOf(node) !== submit) {
        addInteraction(node);
      }
    });
  }

  function draftForm(node: SyntaxNode): void {
    const fields = readFields(node);
    const submit = fields.length === 0 ? undefined : findSubmit(node);
    if (fields.length > 0) {
      const action = nameAction(submit ?? "submit");
      const form = nameForm(toPascalCase(`${layout.screen ?? ""} form`));
      forms.push([`form ${form} @${action}`, ...fields.map(({ source }) => source)].join("\n"));
      actions.push(
        [`action ${action}`, "  input", ...fields.map(({ name }) => `    ${name}`)].join("\n"),
      );
    }
    draftNodes(node.children, submit);
  }

  function addInteraction(node: SyntaxNode): void {
    const label = labelOf(node);
    if (!["Button", "Link"].includes(node.keyword) || !label || handled.has(label)) {
      return;
    }
    handled.add(label);
    interactions.push(
      `when ${quote(label)} is pressed\n  ${
        node.keyword === "Link" ? `transition ${quote(label)}` : "do describe what happens"
      }`,
    );
  }
}

function readFields(form: SyntaxNode): Array<{ name: string; source: string }> {
  const nameField = createNamer("field");
  const fields: Array<{ name: string; source: string }> = [];
  const labels = new Set<string>();
  walkOutsideForms(form.children, (node) => {
    const label = labelOf(node);
    if (!controlElements.has(node.keyword) || !label || labels.has(label)) {
      return;
    }
    labels.add(label);
    const name = nameField(label);
    const type = fieldTypes[node.keyword] ?? (passwordPattern.test(label) ? "password" : "text");
    const isEmail = type === "text" && emailPattern.test(label) && !hasSlots(node);
    fields.push({
      name,
      source: [
        `  field ${name}`,
        `    label ${quote(label)}`,
        `    type ${type}`,
        ...(isEmail ? ["    validation", "      email"] : []),
      ].join("\n"),
    });
  });
  return fields;
}

function hasSlots(node: SyntaxNode): boolean {
  return node.tokens.some((token) => readAttribute(token).name === "slots");
}

function toPascalCase(text: string): string {
  const words = text
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f']/g, "")
    .match(/[A-Za-z0-9]+/g);
  return (words ?? [])
    .slice(0, 5)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")
    .replace(/^\d+/, "");
}

/** Returns a function that turns labels into names it has not returned before. */
function createNamer(fallback: string): (label: string) => string {
  const used = new Set<string>();
  const isPascalCase = /^[A-Z]/.test(fallback);
  return (label) => {
    const words = toPascalCase(label);
    const base = isPascalCase ? words : words.charAt(0).toLowerCase() + words.slice(1);
    let count = base === "" ? 1 : 0;
    let name = "";
    do {
      name = `${base || fallback}${count === 0 ? "" : count}`;
      count += count === 0 ? 2 : 1;
    } while (used.has(name));
    used.add(name);
    return name;
  };
}
