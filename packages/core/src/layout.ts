import {
  keywordRange,
  parseIndentedDocument,
  readText,
  report,
  reportDuplicates,
  reportMissingText,
  reportUnterminated,
  requireTopLevelText,
  suggest,
  unquote,
  walkNodes,
  type ParseResult,
  type SyntaxNode,
  type Token,
} from "./document.js";
import {
  controlElements,
  elements,
  findAttribute,
  findElement,
  listChoices,
  type AttributeDefinition,
  type ElementDefinition,
} from "./language.js";

const documentKeywords = ["screen", "summary"];
/** A word written like an attribute, whether or not its name is known. */
const attributePattern = /^[@:_A-Za-z][\w:.-]*=/;

export interface AttributeToken {
  name: string;
  /** The text after `=`; absent for a flag. */
  value?: string;
  /** The value without its quotes, when it is a double-quoted string. */
  quoted?: string;
}

export function parseViewLayout(source: string): ParseResult {
  const result = parseIndentedDocument(source, "vl");
  requireTopLevelText(result, "screen");
  const views = result.nodes.filter((node) => node.keyword === "View");
  if (views.length !== 1) {
    report(
      result,
      views[1] ?? result.nodes[0] ?? { line: 1, column: 1, length: 0 },
      "vl.view.root",
      "ViewLayout requires exactly one top-level View root.",
    );
  }
  reportDuplicates(result, result.nodes, ({ keyword }) =>
    documentKeywords.includes(keyword) ? keyword : undefined,
  );
  walkNodes(result.nodes, (node, parent) => validateNode(result, node, parent));
  return result;
}

export function readAttribute(token: Token): AttributeToken {
  const separator = token.text.indexOf("=");
  if (separator === -1) {
    return { name: token.text };
  }
  const value = token.text.slice(separator + 1);
  const quoted = unquote(value);
  return {
    name: token.text.slice(0, separator),
    value,
    ...(quoted === undefined ? {} : { quoted }),
  };
}

function validateNode(result: ParseResult, node: SyntaxNode, parent: SyntaxNode | undefined): void {
  if (documentKeywords.includes(node.keyword) && parent === undefined) {
    if (!reportUnterminated(result, node) && !readText(node)) {
      reportMissingText(
        result,
        node,
        "string.quoted",
        `${node.keyword} must use a double-quoted string.`,
      );
    }
    return;
  }

  const element = findElement(node.keyword);
  if (element === undefined) {
    report(
      result,
      keywordRange(node),
      "vl.keyword.unknown",
      `Unknown ViewLayout element "${node.keyword}".`,
      suggest(keywordRange(node), node.keyword, listElementsInside(parent)),
    );
    return;
  }

  validatePosition(result, node, parent);
  const nextAttribute =
    element.attributes.length === 0
      ? undefined
      : new RegExp(`\\s+(?:${element.attributes.join("|")})=`);
  if (!reportUnterminated(result, node, nextAttribute)) {
    validateArguments(result, node, element);
    validateCombinations(result, node, parent);
  }
}

/** Checks attributes that depend on another attribute or on the parent. */
function validateCombinations(
  result: ParseResult,
  node: SyntaxNode,
  parent: SyntaxNode | undefined,
): void {
  const width = node.tokens.find((token) => token.text === "width=anchor");
  if (
    node.keyword === "Overlay" &&
    width !== undefined &&
    !node.tokens.some((token) => token.text === "placement=anchor")
  ) {
    report(result, width, "vl.overlay.anchor", "width=anchor requires placement=anchor.");
  }
  if (
    (parent?.keyword === "Input" || parent?.keyword === "TextArea") &&
    findElement(parent.keyword)?.children.includes(node.keyword) === true &&
    !node.tokens.some((token) => readAttribute(token).name === "pin") &&
    !(node.keyword === "Text" && isHidden(node))
  ) {
    report(
      result,
      node,
      "vl.pin.required",
      `Say where it stays in the ${parent.keyword}, such as pin=${parent.keyword === "Input" ? "right" : "bottom-right"}.`,
    );
  }
}

function listElementsInside(parent: SyntaxNode | undefined): readonly string[] {
  if (parent === undefined) {
    return [...documentKeywords, "View"];
  }
  return (
    findElement(parent.keyword)?.children ??
    elements.flatMap(({ name }) => (name === "View" ? [] : [name]))
  );
}

function validatePosition(
  result: ParseResult,
  node: SyntaxNode,
  parent: SyntaxNode | undefined,
): void {
  if (node.keyword === "View") {
    if (parent !== undefined) {
      report(result, node, "vl.view.position", "View must be the single top-level visual root.");
    }
    return;
  }
  if (parent === undefined) {
    report(result, node, "vl.child.position", `${node.keyword} must be inside View.`);
    return;
  }
  const container = findElement(parent.keyword);
  if (container === undefined && !documentKeywords.includes(parent.keyword)) {
    return;
  }
  if (container?.children.includes(node.keyword) !== true) {
    const owners = elements
      .filter((item) => item.children.includes(node.keyword))
      .map((item) => item.name);
    report(
      result,
      node,
      "vl.child.position",
      owners.length > 3
        ? `${parent.keyword} cannot contain ${node.keyword}.`
        : `${node.keyword} must be directly inside ${owners.join(" or ")}.`,
    );
  }
}

function validateArguments(
  result: ParseResult,
  node: SyntaxNode,
  element: ElementDefinition,
): void {
  let rest = node.tokens;
  if (element.directions !== undefined) {
    rest = validateDirection(result, node, element, element.directions);
  }
  if (element.text !== "none") {
    rest = validateText(result, node, element, rest);
  }

  const seen = new Set<string>();
  for (const token of rest) {
    if (token.quoted !== undefined) {
      report(
        result,
        token,
        "vl.text.unexpected",
        element.text === "none"
          ? `${element.name} has no text of its own; put a Text inside it.`
          : `${element.name} takes one text.`,
      );
      continue;
    }
    validateAttribute(result, token, element, seen);
  }
}

function validateDirection(
  result: ParseResult,
  node: SyntaxNode,
  element: ElementDefinition,
  directions: readonly string[],
): Token[] {
  const [first, ...rest] = node.tokens;
  if (first !== undefined && directions.includes(first.text)) {
    return rest;
  }
  const startsAttributes = first !== undefined && isAttribute(first, element);
  report(
    result,
    first === undefined || startsAttributes ? keywordRange(node) : first,
    `vl.${element.name.toLowerCase()}.direction`,
    `${element.name} requires a direction: ${directions.join(" or ")}.`,
    first === undefined || startsAttributes ? undefined : suggest(first, first.text, directions),
  );
  return startsAttributes ? node.tokens : rest;
}

function validateText(
  result: ParseResult,
  node: SyntaxNode,
  element: ElementDefinition,
  tokens: Token[],
): Token[] {
  const first = tokens[0]?.quoted;
  if (first !== undefined) {
    if (first === "" && element.name !== "Text") {
      report(
        result,
        tokens[0] ?? node,
        "vl.text.empty",
        `${element.name} requires text; only Text can be empty.`,
      );
    }
    return tokens.slice(1);
  }
  const attributeIndex = tokens.findIndex((token) => isAttribute(token, element));
  const unquoted = attributeIndex === -1 ? tokens : tokens.slice(0, attributeIndex);
  if (element.text === "required" || unquoted.length > 0) {
    reportMissingText(
      result,
      node,
      "string.quoted",
      `${element.name} requires double-quoted text.`,
      unquoted,
    );
  }
  return tokens.slice(unquoted.length);
}

function isAttribute(token: Token, element: ElementDefinition): boolean {
  return (
    element.attributes.includes(readAttribute(token).name) || attributePattern.test(token.text)
  );
}

function validateAttribute(
  result: ParseResult,
  token: Token,
  element: ElementDefinition,
  seen: Set<string>,
): void {
  const { name, value, quoted } = readAttribute(token);
  const definition = element.attributes.includes(name) ? findAttribute(name) : undefined;
  if (definition === undefined) {
    report(
      result,
      token,
      "vl.attribute.unknown",
      element.attributes.length === 0
        ? `${element.name} has no attributes, but found "${name}".`
        : `Unknown attribute "${name}" on ${element.name}. Use one of: ${element.attributes.join(", ")}.`,
      suggest({ ...token, length: name.length }, name, element.attributes),
    );
    return;
  }

  const key = definition.group ?? name;
  if (seen.has(key)) {
    report(
      result,
      token,
      "vl.attribute.duplicate",
      definition.group === undefined
        ? `${name} is already set on this ${element.name}.`
        : `Only one ${definition.group} can be set on ${element.name}.`,
    );
    return;
  }
  seen.add(key);

  if (!acceptsValue(definition, element, value, quoted)) {
    const valueRange = {
      line: token.line,
      column: token.column + name.length + 1,
      length: value?.length ?? 0,
    };
    report(
      result,
      token,
      "vl.attribute.value",
      describeValue(definition, element),
      definition.value.type === "choice" && value !== undefined
        ? suggest(valueRange, value, listChoices(definition, element))
        : undefined,
    );
  }
}

function acceptsValue(
  definition: AttributeDefinition,
  element: ElementDefinition,
  value: string | undefined,
  quoted: string | undefined,
): boolean {
  const expected = definition.value;
  switch (expected.type) {
    case "flag":
      return value === undefined;
    case "choice":
      return value !== undefined && listChoices(definition, element).includes(value);
    case "integer":
      return (
        value !== undefined &&
        /^\d+$/.test(value) &&
        Number(value) >= expected.min &&
        Number(value) <= expected.max
      );
    case "ratio":
      return value !== undefined && /^[1-9]\d*:[1-9]\d*$/.test(value);
    case "lines": {
      const [, first, last] = value?.match(/^([1-9]\d?)(?:-([1-9]\d?))?$/) ?? [];
      return (
        first !== undefined &&
        (last === undefined || (element.name === "TextArea" && Number(first) < Number(last)))
      );
    }
    case "text":
      return quoted !== undefined;
  }
}

function describeValue(definition: AttributeDefinition, element: ElementDefinition): string {
  const { name, value: expected } = definition;
  switch (expected.type) {
    case "flag":
      return `${name} is written without a value.`;
    case "choice":
      return `${name} must be one of: ${listChoices(definition, element).join(", ")}.`;
    case "integer":
      return `${name} must be a whole number from ${expected.min} to ${expected.max}.`;
    case "ratio":
      return `${name} must be written as width:height, such as 16:9.`;
    case "lines":
      return element.name === "TextArea"
        ? `${name} must be a number from 1 to 99, such as 3, or a smallest and largest number, such as 1-6.`
        : `${name} must be a number of lines from 1 to 99.`;
    case "text":
      return `${name} must be double-quoted text, such as ${name}="Example".`;
  }
}

/** Labels of buttons that do not submit the form they are in. */
const otherButtonPattern =
  /^(?:cancel|close|back|previous|reset|clear|취소|닫기|뒤로|이전|초기화|지우기)$|^(?:show|hide)\b/i;

/** Visits every element, but not the content of a Form among them. */
export function walkOutsideForms(
  nodes: readonly SyntaxNode[],
  visit: (node: SyntaxNode) => void,
): void {
  for (const node of nodes) {
    visit(node);
    if (node.keyword !== "Form") {
      walkOutsideForms(node.children, visit);
    }
  }
}

export function labelOf(node: SyntaxNode): string | undefined {
  return node.tokens[0]?.quoted;
}

/**
 * Finds the text of the button that submits a Form. A button inside a field
 * usually changes only that field, so it counts when the Form has no other;
 * then the last one submits, as in a chat.
 */
export function findSubmit(form: SyntaxNode): string | undefined {
  const beside: SyntaxNode[] = [];
  const inside: SyntaxNode[] = [];
  walkOutsideForms(form.children, (node) => {
    const isField = node.keyword === "Input" || node.keyword === "TextArea";
    const children = isField ? node.children : [];
    inside.unshift(...children.filter(isSubmit).toReversed());
    if (isSubmit(node)) {
      beside.push(node);
    }
  });
  const others = beside.filter((node) => !inside.includes(node));
  const submit = others.find((node) => !isHidden(node)) ?? others[0] ?? inside[0];
  return submit === undefined ? undefined : labelOf(submit);
}

function isHidden(node: SyntaxNode): boolean {
  return node.tokens.some((token) => token.text === "label=hidden");
}

function isSubmit(node: SyntaxNode): boolean {
  const label = labelOf(node);
  return node.keyword === "Button" && Boolean(label) && !otherButtonPattern.test(label ?? "");
}

/** Lists the texts of the buttons that submit the Forms that contain one of the fields. */
export function findSubmits(layout: ParseResult, fieldLabels: readonly string[]): string[] {
  const texts: string[] = [];
  walkNodes(layout.nodes, (node) => {
    if (node.keyword !== "Form") {
      return;
    }
    let hasField = false;
    walkOutsideForms(node.children, (child) => {
      hasField ||= controlElements.has(child.keyword) && fieldLabels.includes(labelOf(child) ?? "");
    });
    const text = hasField ? findSubmit(node) : undefined;
    if (text !== undefined) {
      texts.push(text);
    }
  });
  return texts;
}
