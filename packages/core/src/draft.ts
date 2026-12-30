import { quote, type ParseResult, type SyntaxNode } from "./document.js";
import { controlElements, interactiveElements } from "./language.js";
import { findSubmit, labelOf, readAttribute, walkOutsideForms } from "./layout.js";
import { listOpenOverlays, listPlaces, type LayoutPlace, type Narrowing } from "./pair.js";

const passwordPattern = /password|비밀번호/i;
const emailPattern = /e-?mail|이메일/i;

/**
 * Writes a first spec document for a layout document: a form and its action for
 * every Form, and a `when` line for every button and link that submits none. A
 * text in two or more Overlays gets a line with `in` for each of them. A submit
 * button gets one too when the line for the same text outside every Overlay
 * would otherwise be ambiguous.
 *
 * Names come from the English words of a label, and are numbered when a label
 * has none.
 */
export function draftViewSpec(layout: ParseResult): string {
  const nameForm = createNamer("Form");
  const nameAction = createNamer("action");
  const forms: string[] = [];
  const interactions: string[] = [];
  const actions: string[] = [];
  const handled = new Set<string>();
  const places = listPlaces(layout);
  const unsubmitting = new Set<SyntaxNode>();

  draftNodes(layout.nodes);
  unsubmitting.forEach(addInteraction);

  return `${[
    `screen ${quote(layout.screen ?? "Screen")}`,
    ...forms,
    ...interactions,
    ...actions,
  ].join("\n\n")}\n`;

  function draftNodes(nodes: readonly SyntaxNode[], submit?: string): void {
    walkOutsideForms(nodes, (node) => {
      if (node.keyword === "Form") {
        draftForm(node);
      } else if (submit === undefined || labelOf(node) !== submit) {
        unsubmitting.add(node);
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
    if (listOpenOverlays(places, label, interactiveElements).length < 2) {
      addWhen(node.keyword, label, quote(label));
      return;
    }
    const pressable = places.filter(
      (place) => place.text === label && ["Button", "Link"].includes(place.element),
    );
    const drafted = pressable.filter((place) => unsubmitting.has(place.node));
    const outside = new Set(
      drafted.flatMap(({ element, overlay }) => (overlay === undefined ? [element] : [])),
    );
    let inOverlays = mapOverlays(drafted);
    const isStillOpen = [...outside].some(
      (element) =>
        listOpenOverlays(places, label, new Set([element]), narrow(inOverlays)).length > 1,
    );
    if (isStillOpen) {
      inOverlays = new Map([...mapOverlays(pressable), ...inOverlays]);
    }
    for (const [overlay, element] of inOverlays) {
      addWhen(element, label, `${quote(label)} in ${quote(overlay)}`);
    }
    const isNamed =
      listOpenOverlays(places, label, interactiveElements, narrow(inOverlays)).length > 1;
    for (const element of isNamed ? outside : [...outside].slice(0, 1)) {
      addWhen(element, label, `${isNamed ? `${element} ` : ""}${quote(label)}`);
    }
  }

  function addWhen(element: string, label: string, target: string): void {
    interactions.push(
      `when ${target} is pressed\n  ${
        element === "Link" ? `transition ${quote(label)}` : "do describe what happens"
      }`,
    );
  }
}

/** The element to write a line for in each Overlay of these places. */
function mapOverlays(places: readonly LayoutPlace[]): Map<string, string> {
  return new Map(
    places.flatMap(({ element, overlay }) =>
      overlay === undefined ? [] : [[overlay, element] as const],
    ),
  );
}

function narrow(inOverlays: ReadonlyMap<string, string>): Narrowing[] {
  return [...inOverlays.keys()].map((area) => ({ area }));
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
    const isInput = node.keyword === "Input";
    const isPassword = isInput && passwordPattern.test(label);
    const isEmail = isInput && !isPassword && emailPattern.test(label) && !hasSlots(node);
    fields.push({
      name,
      source: [
        `  field ${name}`,
        `    label ${quote(label)}`,
        ...(isPassword ? ["    type password"] : []),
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
