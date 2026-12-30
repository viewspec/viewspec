import {
  keywordRange,
  parseIndentedDocument,
  readText,
  replaceWith,
  report,
  reportDuplicates,
  reportMissingText,
  reportUnterminated,
  reportWarning,
  requireTopLevelText,
  suggest,
  unquote,
  walkNodes,
  type Fix,
  type ParseResult,
  type Range,
  type SyntaxNode,
  type Token,
} from "./document.js";
import {
  conditions,
  events,
  findKeywords,
  interactiveElements,
  screenEvents,
  stepNames,
  valueChanges,
  valueTypes,
  type KeywordArgument,
  type KeywordDefinition,
  earlierFieldTypes,
} from "./language.js";
import { closest } from "./similarity.js";

const pascalCasePattern = /^[A-Z][A-Za-z0-9]*$/;
const camelCasePattern = /^[a-z][A-Za-z0-9]*$/;
const annotationPattern = /^@[a-z][A-Za-z0-9]*$/;
const numberPattern = /^-?\d+(\.\d+)?$/;
const countPattern = /^\d+$/;
const propertyPattern =
  /^([a-z][A-Za-z0-9]*):\s+((?:optional\s+)?(?:list\s+of\s+)?)([A-Za-z][A-Za-z0-9]*)$/;
const earlierPropertyPattern = /^([a-z][A-Za-z0-9]*)(\??):\s*([A-Za-z][A-Za-z0-9]*)(\[\])?$/;
const earlierTypes: Readonly<Record<string, string>> = { string: "text", Date: "date" };
const interactionPattern = /(?<!\s)\s+(?:is\s\S.*|changes|comes\s.*)$/;
/** Also matches an unclosed string, so that reading a long one stays fast. */
const stringPattern = /"(?:[^"\\]|\\.)*(?:"|\\?$)/g;
/** Matches what programming languages read differently, such as `\d`, `\p{L}`, and `(?<name>`. */
const unportablePattern = /\\[A-Za-z0-9]|\(\?(?!:)/;

const childCodes: Readonly<Record<string, string>> = {
  document: "vsp.keyword.topLevel",
  form: "vsp.form.child",
  field: "vsp.field.child",
  validation: "vsp.validation.rule",
  action: "vsp.action.child",
  exceptionCase: "vsp.exception.child",
};

const argumentCodes: Readonly<Record<string, string>> = {
  screen: "string.quoted",
  form: "vsp.form.syntax",
  show: "vsp.show.syntax",
  disable: "vsp.disable.syntax",
  when: "vsp.when.syntax",
  shared: "vsp.state.name",
  resource: "vsp.resource.name",
  action: "vsp.action.name",
  field: "vsp.field.name",
  label: "vsp.field.label",
  type: "vsp.field.type",
  message: "vsp.exception.message",
};

export function parseViewSpec(source: string): ParseResult {
  const result = parseIndentedDocument(source, "vsp");
  requireTopLevelText(result, "screen");
  validateStatements(result, result.nodes, "document");
  validateReferences(result);
  validateMatchReferences(result);
  warnUnusedNames(result);
  return result;
}

export interface WhenParts {
  /** The element name before the labels; absent when the line applies to any element. */
  element?: Token;
  labels: Token[];
  /** The area after `in`, such as `"Edit order"` in `"Cancel" in "Edit order"`. */
  area?: Token;
  /** The words after the last label or the area, such as `is pressed`. */
  event?: Token;
  /** Whether the labels are separated as in `"A", "B", or "C"`. */
  isList: boolean;
}

/** Splits a `when` line into its optional element, its labels, and its interaction. */
export function readWhen(node: SyntaxNode): WhenParts {
  const strings = readStrings(node);
  const [previous, last] = strings.slice(-2);
  const area =
    previous && last && textBetween(node, endOf(previous), last.column) === " in "
      ? last
      : undefined;
  const labels = area === undefined ? strings : strings.slice(0, -1);
  const first = node.tokens[0];
  const hasElement = first !== undefined && /^[A-Za-z]/.test(first.text) && labels.length > 0;
  const lastEnd = endOf(strings.at(-1) ?? keywordRange(node));
  const event = sliceLine(node, lastEnd, node.column + node.length);
  const separators = labels
    .slice(1)
    .map((label, index) => textBetween(node, endOf(labels[index] ?? label), label.column));
  const start = hasElement ? endOf(first) : endOf(keywordRange(node));
  return {
    ...(hasElement ? { element: first } : {}),
    labels,
    ...(area === undefined ? {} : { area }),
    ...(event === undefined ? {} : { event }),
    isList:
      textBetween(node, start, labels[0]?.column ?? start).trim() === "" &&
      separators.every((separator, index) =>
        index === separators.length - 1 ? /^(?:,? or) $/.test(separator) : separator === ", ",
      ),
  };
}

/** Whether a `when` line about labels reads as written, ending in an interaction. */
export function isInteraction({ element, event, isList }: WhenParts): boolean {
  return (
    isList &&
    (element === undefined || interactiveElements.has(element.text)) &&
    events.some(({ name }) => name === event?.text)
  );
}

function isValueName(text: string): boolean {
  return camelCasePattern.test(text) || pascalCasePattern.test(text);
}

/** Reads the value of a `when` line about a value, such as `Trips` in `when Trips becomes empty`. */
function readChangedValue(node: SyntaxNode): Token | undefined {
  const [value] = node.tokens;
  const isChange =
    value !== undefined &&
    isValueName(value.text) &&
    valueChanges.some((change) => node.args === `${value.text} ${change}`);
  return isChange ? value : undefined;
}

/** Whether words stand between the first word of a `when` line and its first label. */
function hasWordsBeforeLabel(node: SyntaxNode, { element, labels: [label] }: WhenParts): boolean {
  return (
    element !== undefined &&
    label !== undefined &&
    textBetween(node, endOf(element), label.column).trim() !== ""
  );
}

export interface ShowParts {
  /**
   * Whether the line repeats samples, shows a value, or says when a text is
   * visible: by a value, or by how far a region is scrolled.
   */
  form: "each" | "value" | "condition" | "position";
  /** The value; for `position`, the text of an element in the region. */
  name: Token;
  text: Token;
}

/** Splits a `show` line into the value and the text it connects. */
export function readShow(node: SyntaxNode): ShowParts | undefined {
  const [text, region, ...others] = readStrings(node);
  if (text === undefined || others.length > 0) {
    return undefined;
  }
  if (region !== undefined) {
    const between = textBetween(node, endOf(text), region.column);
    const before = textBetween(node, node.column, text.column);
    const after = textBetween(node, endOf(region), node.column + node.length);
    return before === "show " &&
      between === " when " &&
      /^ is (?:not )?at the (?:start|end)$/.test(after)
      ? { form: "position", name: region, text }
      : undefined;
  }
  const forms = [
    ["each", /^show each item in (\S+) like the samples in ""$/],
    ["value", /^show (\S+) in ""$/],
    ["condition", conditionLine("show")],
  ] as const;
  for (const [form, pattern] of forms) {
    const name = matchValue(node, text, pattern);
    if (name !== undefined) {
      return { form, name, text };
    }
  }
  return undefined;
}

export interface DisableParts {
  text: Token;
  /** The area after `in`. */
  area?: Token;
  /** The value of the condition, such as `Items` in `disable "Pay" when Items is empty`. */
  value: Token;
}

/** Splits a `disable` line into its text, its optional area, and its value. */
export function readDisabled(node: SyntaxNode): DisableParts | undefined {
  const [text, area] = readStrings(node);
  if (
    text === undefined ||
    (area !== undefined && textBetween(node, endOf(text), area.column) !== " in ")
  ) {
    return undefined;
  }
  const target = area === undefined ? text : { ...text, length: endOf(area) - text.column };
  const value = matchValue(node, target, conditionLine("disable"));
  return value === undefined ? undefined : { text, ...(area === undefined ? {} : { area }), value };
}

/** Matches a line that says a condition of a value about one text. */
function conditionLine(keyword: string): RegExp {
  return new RegExp(`^${keyword} "" when (\\S+) is (?:${conditions.join("|")})$`);
}

/** Finds the value that a line names, matching the line with its string emptied. */
function matchValue(node: SyntaxNode, text: Token, pattern: RegExp): Token | undefined {
  const line = `${textBetween(node, node.column, text.column)}""${textBetween(node, endOf(text), node.column + node.length)}`;
  const word = line.match(pattern)?.[1];
  return word === undefined ? undefined : node.tokens.findLast((token) => token.text === word);
}

/** Finds every complete string on a line, also when other characters touch it. */
export function readStrings(node: SyntaxNode): Token[] {
  return [...node.text.matchAll(stringPattern)].flatMap((match) => {
    const quoted = unquote(match[0]);
    return quoted === undefined
      ? []
      : {
          line: node.line,
          column: node.column + match.index,
          length: match[0].length,
          text: match[0],
          quoted,
        };
  });
}

function endOf({ column, length }: Range): number {
  return column + length;
}

function textBetween(node: SyntaxNode, start: number, end: number): string {
  return node.text.slice(start - node.column, end - node.column);
}

function sliceLine(node: SyntaxNode, start: number, end: number): Token | undefined {
  const slice = textBetween(node, start, end);
  const text = slice.trim();
  return text === ""
    ? undefined
    : { line: node.line, column: start + slice.indexOf(text), length: text.length, text };
}

/** Lists the names of the values that `state` and `shared` declare. */
export function listValues(result: ParseResult): string[] {
  return result.nodes
    .filter((node) => node.keyword === "state" || node.keyword === "shared")
    .flatMap((node) => node.children.flatMap((child) => readPropertyName(child) ?? []));
}

/** Lists the names declared with a top-level keyword, such as every `action`. */
export function listDeclarations(result: ParseResult, keyword: string): string[] {
  return result.nodes.flatMap((node) => {
    const name = node.keyword === keyword ? node.tokens[0]?.text : undefined;
    return name === undefined ? [] : [name];
  });
}

function validateStatements(
  result: ParseResult,
  nodes: readonly SyntaxNode[],
  parent: string,
): void {
  const candidates = findKeywords(parent);
  for (const node of nodes) {
    validateStatement(result, node, parent);
  }
  reportDuplicates(result, nodes, (node) => {
    const keyword = candidates.find((item) => item.name === node.keyword);
    if (keyword === undefined || keyword.repeats === "freely") {
      return undefined;
    }
    return keyword.repeats === "withOtherName"
      ? `${node.keyword} ${node.args.split(/\s@/)[0]?.trimEnd()}`
      : node.keyword;
  });
}

function validateStatement(result: ParseResult, node: SyntaxNode, parent: string): void {
  const candidates = findKeywords(parent);
  const keyword = candidates.find((item) => item.name === node.keyword);
  if (keyword === undefined && parent === "document" && reportEarlier(result, node)) {
    return;
  }
  if (keyword === undefined && (parent === "when" || parent === "success")) {
    validateUnknownStep(result, node, candidates);
    return;
  }
  if (keyword === undefined) {
    const names = candidates.map((item) => item.name);
    report(
      result,
      keywordRange(node),
      childCodes[parent] ?? "vsp.child.unexpected",
      `Unexpected "${node.keyword}". Use one of: ${names.join(", ")}.`,
      suggest(keywordRange(node), node.keyword, names),
    );
    return;
  }

  const nextArgument = node.keyword === "when" ? interactionPattern : undefined;
  if (!reportUnterminated(result, node, nextArgument)) {
    validateArgument(result, node, keyword);
  }
  validateChildren(result, node);
}

/** Explains what replaces a line of the notation before `when`. */
function reportEarlier(result: ParseResult, node: SyntaxNode): boolean {
  if (node.keyword === "uses") {
    const { line, column, length } = node;
    report(
      result,
      node,
      "vsp.uses.removed",
      "Remove this line: a .vsp goes with the .vl files of the same name.",
      { line, column, length, title: "Remove this line", text: "", removesLine: true },
    );
    rejectChildren(result, node);
    return true;
  }
  const messages: ReadonlyMap<string, string> = new Map([
    ["trigger", 'Write what happens under a line such as: when "Save" is pressed.'],
    ["on", 'Write the interaction after the label, as in: when "Save" is pressed.'],
    ["local", "Write state, without a name."],
  ]);
  const message = messages.get(node.keyword);
  if (message === undefined) {
    return false;
  }
  const hasState = result.nodes.some(
    (other) => other.keyword === "state" || (other !== node && other.keyword === "local"),
  );
  report(
    result,
    node,
    "vsp.syntax.earlier",
    message,
    node.keyword === "local" && !hasState ? replaceWith(node, "state") : undefined,
  );
  return true;
}

/** Reports a line under `when` or `success` that does not start with a step of that place. */
function validateUnknownStep(
  result: ParseResult,
  node: SyntaxNode,
  steps: readonly KeywordDefinition[],
): void {
  if (stepNames.includes(node.keyword)) {
    report(
      result,
      keywordRange(node),
      "vsp.child.unexpected",
      `"${node.keyword}" can only be written under when.`,
    );
  } else if (!reportUnterminated(result, node)) {
    const glued = steps.find(({ name }) => node.keyword.startsWith(`${name}"`))?.name;
    if (glued !== undefined) {
      report(result, keywordRange(node), "vsp.step.unknown", `Add a space after "${glued}".`, {
        line: node.line,
        column: node.column + glued.length,
        length: 0,
        title: "Add a space",
        text: " ",
      });
      rejectChildren(result, node);
      return;
    }
    const similar = suggest(
      keywordRange(node),
      node.keyword,
      steps.map(({ name }) => name),
    );
    const step = steps.find(({ name }) => name === similar?.text);
    const fix = step !== undefined && acceptsArgument(step.argument, node) ? similar : undefined;
    report(
      result,
      keywordRange(node),
      "vsp.step.unknown",
      fix === undefined
        ? "This line is not a step. To describe what happens in free words, start it with do."
        : `"${node.keyword}" is not a step. Did you mean "${fix.text}"?`,
      fix ?? {
        line: node.line,
        column: node.column,
        length: 0,
        title: "Start the line with do",
        text: "do ",
      },
    );
  }
  rejectChildren(result, node);
}

function validateChildren(result: ParseResult, node: SyntaxNode): void {
  switch (node.keyword) {
    case "state":
    case "shared":
      for (const child of node.children) {
        validateStateProperty(result, child);
      }
      reportDuplicates(result, node.children, readPropertyName);
      return;
    case "input":
    case "output":
      for (const child of node.children) {
        validateName(result, child, `vsp.action.${node.keyword}`, `${node.keyword} entries`);
        rejectChildren(result, child);
      }
      reportDuplicates(result, node.children, ({ text }) => text);
      return;
    case "exception":
      for (const child of node.children) {
        validateException(result, child);
      }
      reportDuplicates(result, node.children, ({ text }) => text);
      return;
  }

  if (findKeywords(node.keyword).length === 0) {
    rejectChildren(result, node);
    return;
  }
  validateStatements(result, node.children, node.keyword);
  if (node.keyword === "when" && node.children.length === 0) {
    report(result, node, "vsp.when.empty", "Write below this line what happens.");
  }
  if (node.keyword === "field") {
    requireChild(result, node, "label", "field requires a double-quoted label.");
  }
}

/** Reads the name of a value, such as `email` in `email: optional text`. */
function readPropertyName(node: SyntaxNode): string | undefined {
  return node.text.split(/\??:/)[0] || undefined;
}

function validateStateProperty(result: ParseResult, node: SyntaxNode): void {
  rejectChildren(result, node);
  const [, , prefix = "", type = ""] = node.text.match(propertyPattern) ?? [];
  const [, name = "", mark, earlierType = "", brackets] =
    node.text.match(earlierPropertyPattern) ?? [];
  const resources = listDeclarations(result, "resource");
  const isEarlier =
    mark === "?" ||
    brackets !== undefined ||
    (Object.hasOwn(earlierTypes, earlierType || type) && !resources.includes(type));
  if (isEarlier) {
    const newType = `${brackets === undefined ? prefix : "list of "}${earlierTypes[earlierType || type] ?? earlierType}`;
    const start = node.text.search(/:\s*/) + (node.text.match(/:\s*/)?.[0].length ?? 0);
    const range = { line: node.line, column: node.column + start, length: node.length - start };
    report(
      result,
      node,
      "vsp.syntax.earlier",
      "Write types in words: text, number, boolean, date, list of text, optional text.",
      mark === "?"
        ? replaceWith(node, `${name}: optional ${newType}`)
        : replaceWith(range, newType),
    );
    return;
  }
  if (type === "") {
    report(
      result,
      node,
      "vsp.state.property",
      `Write a name and a type, such as "goal: number". Types: ${valueTypes.join(", ")}, or a resource, after "optional" or "list of" when needed.`,
      earlierType === "" ? undefined : replaceWith(node, `${name}: ${earlierType}`),
    );
    return;
  }
  const types = [...valueTypes, ...resources];
  if (!types.includes(type)) {
    const range = {
      line: node.line,
      column: node.column + node.length - type.length,
      length: type.length,
    };
    report(
      result,
      range,
      "vsp.state.type",
      `"${type}" is not a type. Use ${valueTypes.join(", ")}, or a resource of this document.`,
      suggest(range, type, types),
    );
  }
}

function validateException(result: ParseResult, node: SyntaxNode): void {
  validateName(result, node, "vsp.exception.name", "exception names");
  validateStatements(result, node.children, "exceptionCase");
  requireChild(result, node, "message", "exception requires a double-quoted message.");
}

function validateName(result: ParseResult, node: SyntaxNode, code: string, subject: string): void {
  if (!camelCasePattern.test(node.text)) {
    report(
      result,
      node,
      code,
      `${subject} must use camelCase.`,
      changeFirstLetter(node, node.text, camelCasePattern),
    );
  }
}

function rejectChildren(result: ParseResult, node: SyntaxNode): void {
  for (const child of node.children) {
    report(result, child, "vsp.child.unexpected", `"${node.keyword}" cannot contain other lines.`);
  }
}

function requireChild(
  result: ParseResult,
  node: SyntaxNode,
  keyword: string,
  message: string,
): void {
  if (!node.children.some((child) => child.keyword === keyword)) {
    report(result, node, argumentCodes[keyword] ?? "vsp.argument.value", message);
  }
}

function validateArgument(
  result: ParseResult,
  node: SyntaxNode,
  { argument, example, name }: KeywordDefinition,
): void {
  const code = argumentCodes[name] ?? "vsp.argument.value";
  const first = node.tokens[0];
  if (acceptsArgument(argument, node)) {
    if (name === "regex" && unportablePattern.test(first?.quoted ?? "")) {
      report(
        result,
        first ?? node,
        "vsp.regex.portable",
        "Programming languages read this pattern differently. Write sets such as [0-9] or [A-Za-z].",
      );
    }
    return;
  }
  const message = `${describeArgument(name, argument, node)} Example: ${example.split("\n")[0]}`;
  if (argument.type === "text") {
    reportMissingText(result, node, code, message);
    return;
  }
  if (first === undefined) {
    report(result, node, code, message);
    return;
  }
  const last = node.tokens.at(-1) ?? first;
  const range = {
    line: node.line,
    column: first.column,
    length: last.column + last.length - first.column,
  };
  const earlierElements = name === "type" ? earlierFieldTypes.get(node.args) : undefined;
  if (earlierElements !== undefined) {
    const control =
      earlierElements.length === 0
        ? ""
        : ` Make sure the control in the .vl is a ${earlierElements.join(" or ")}.`;
    report(
      result,
      range,
      code,
      `Remove this line: without type, a field is text entry or takes the kind of its element in the .vl.${control} ${message}`,
      { ...range, title: "Remove this line", text: "", removesLine: true },
    );
    return;
  }
  report(result, range, code, message, suggestArgument(argument, range, node));
}

function acceptsArgument(argument: KeywordArgument, node: SyntaxNode): boolean {
  const [first, second] = node.tokens;
  switch (argument.type) {
    case "none":
      return first === undefined;
    case "text":
      return Boolean(readText(node));
    case "number":
      return numberPattern.test(node.args);
    case "count":
      return countPattern.test(node.args);
    case "camelName":
      return camelCasePattern.test(node.args);
    case "pascalName":
      return pascalCasePattern.test(node.args);
    case "choice":
      return argument.values.includes(node.args);
    case "form":
      return (
        node.tokens.length === 2 &&
        pascalCasePattern.test(first?.text ?? "") &&
        annotationPattern.test(second?.text ?? "")
      );
    case "show":
      return readShow(node) !== undefined;
    case "disable":
      return readDisabled(node) !== undefined;
    case "words":
      return first !== undefined;
    case "update":
      return (
        camelCasePattern.test(first?.text ?? "") &&
        node.tokens.length <= 2 &&
        (second === undefined || second.quoted !== undefined)
      );
    case "when": {
      const parts = readWhen(node);
      if (parts.labels.length === 0) {
        return (
          screenEvents.some(({ name }) => name === node.args) ||
          readChangedValue(node) !== undefined
        );
      }
      return isInteraction(parts);
    }
  }
}

function describeArgument(name: string, argument: KeywordArgument, node: SyntaxNode): string {
  switch (argument.type) {
    case "none":
      return `${name} is written alone on its line.`;
    case "text":
      return `${name} requires double-quoted text.`;
    case "number":
      return `${name} requires a number.`;
    case "count":
      return `${name} requires a whole number.`;
    case "camelName":
      return `${name} requires a camelCase name.`;
    case "pascalName":
      return `${name} requires a PascalCase name.`;
    case "choice":
      return `${name} must be one of: ${argument.values.join(", ")}.`;
    case "form":
      return "form requires a PascalCase name and the action that submits it.";
    case "show":
      return 'show connects a value and a text: show goal in "350", show "None" when Items is empty (or is not empty, is true, is false), show "Newest" when "Messages" is not at the end, or show each item in Items like the samples in "Items".';
    case "disable":
      return 'disable names a text and a condition of a value: disable "Search" when isDriving is true (or is false, is empty, is not empty).';
    case "words":
      return `${name} requires words that say what happens.`;
    case "update":
      return "update requires the name of a value, and optionally a double-quoted note.";
    case "when": {
      const parts = readWhen(node);
      const { element, labels, isList } = parts;
      const isUnknown = element !== undefined && !interactiveElements.has(element.text);
      if (labels.length === 0 || (isUnknown && hasWordsBeforeLabel(node, parts))) {
        const subjects = screenEvents.map(({ name }) => name).join(", ");
        return `when requires the double-quoted label of an element. Without a label, write ${subjects}, or a value followed by one of: ${valueChanges.join(", ")}.`;
      }
      if (isUnknown) {
        return `when cannot name ${element.text}. Use one of: ${[...interactiveElements].join(", ")}.`;
      }
      const hasEarlyIn = labels
        .slice(1)
        .some(
          (label, index) =>
            textBetween(node, endOf(labels[index] ?? label), label.column) === " in ",
        );
      if (hasEarlyIn) {
        return 'Write in once, after the last text, as in "A" or "B" in "C".';
      }
      return isList
        ? `After the label, write one of: ${events.map((event) => event.name).join(", ")}.`
        : 'Separate labels as in "A" or "B", or "A", "B", or "C".';
    }
  }
}

function suggestArgument(
  argument: KeywordArgument,
  range: Range,
  node: SyntaxNode,
): Fix | undefined {
  switch (argument.type) {
    case "choice":
      return suggest(range, node.args, argument.values);
    case "camelName":
      return changeFirstLetter(range, node.args, camelCasePattern);
    case "pascalName":
      return changeFirstLetter(range, node.args, pascalCasePattern);
    case "when": {
      const parts = readWhen(node);
      const { element, labels, event, isList } = parts;
      if (labels.length === 0) {
        return suggestSubject(range, node);
      }
      if (element !== undefined && !interactiveElements.has(element.text)) {
        return hasWordsBeforeLabel(node, parts)
          ? undefined
          : suggest(element, element.text, interactiveElements);
      }
      return event === undefined || !isList
        ? undefined
        : suggest(
            event,
            event.text,
            events.map(({ name }) => name),
          );
    }
    case "disable":
      return suggestCondition(node);
    default:
      return undefined;
  }
}

/** Fixes the condition of a `disable` line, leaving its text and value as written. */
function suggestCondition(node: SyntaxNode): Fix | undefined {
  const [label, ...words] = node.tokens;
  const area = words[0]?.text === "in" && words[1]?.quoted !== undefined ? words[1] : undefined;
  const [when, value, ...rest] = area === undefined ? words : words.slice(2);
  const [first] = rest;
  const last = rest.at(-1);
  const written = rest.map(({ text }) => text).join(" ");
  if (
    label?.quoted === undefined ||
    when?.text !== "when" ||
    !isValueName(value?.text ?? "") ||
    first === undefined ||
    last === undefined ||
    node.args !==
      `${label.text}${area === undefined ? "" : ` in ${area.text}`} when ${value?.text} ${written}`
  ) {
    return undefined;
  }
  const change = closest(
    written.replace(/^becomes /, "is "),
    conditions.map((condition) => `is ${condition}`),
  );
  const dropsNegation = /!|\b(?:isn'?t|no|un)/i.test(written) && !change?.includes("not");
  const range = { line: node.line, column: first.column, length: endOf(last) - first.column };
  return change === undefined || dropsNegation ? undefined : replaceWith(range, change);
}

/** Fixes a `when` line without a label, about the screen or a value. */
function suggestSubject(range: Range, node: SyntaxNode): Fix | undefined {
  const words = node.tokens.map(({ text }) => text);
  const screenFix = suggest(
    range,
    words.join(" "),
    screenEvents.map(({ name }) => name),
  );
  const [value = "", ...rest] = words;
  if (screenFix !== undefined || !isValueName(value)) {
    return screenFix;
  }
  const change = closest(rest.join(" ").replace(/^is /, "becomes "), valueChanges);
  return change === undefined ? undefined : replaceWith(range, `${value} ${change}`);
}

function changeFirstLetter(range: Range, value: string, pattern: RegExp): Fix | undefined {
  const first = value.charAt(0);
  const swapped = first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase();
  const text = swapped + value.slice(1);
  return pattern.test(text) ? replaceWith(range, text) : undefined;
}

/** Checks that values and actions named in the document are declared in it. */
function validateReferences(result: ParseResult): void {
  const actions = listDeclarations(result, "action");
  const values = listValues(result);
  const resources = listDeclarations(result, "resource");
  const names = [...values, ...resources];
  walkNodes(result.nodes, (node, parent) => {
    const token = node.tokens[0];
    if (node.keyword === "form" && parent === undefined) {
      const action = node.tokens[1];
      if (action !== undefined && annotationPattern.test(action.text)) {
        check(action, actions, "@", "vsp.form.action", "form references missing action");
      }
    } else if (node.keyword === "show" && parent === undefined) {
      const show = readShow(node);
      const name = show?.form === "position" ? undefined : show?.name;
      check(name, names, "", "vsp.show.name", "No state or resource is named");
    } else if (node.keyword === "disable" && parent === undefined) {
      check(
        readDisabled(node)?.value,
        names,
        "",
        "vsp.disable.name",
        "No state or resource is named",
      );
    } else if (node.keyword === "when" && parent === undefined) {
      check(readChangedValue(node), names, "", "vsp.when.name", "No state or resource is named");
    } else if (parent?.keyword === "when" || parent?.keyword === "success") {
      const isName = camelCasePattern.test(token?.text ?? "");
      if (node.keyword === "update" && isName) {
        check(token, values, "", "vsp.update.name", "No state is named");
      }
      if (node.keyword === "invalidate" && pascalCasePattern.test(token?.text ?? "")) {
        check(token, resources, "", "vsp.invalidate.resource", "No resource is named");
      }
      if (node.keyword === "run" && parent.keyword === "when" && isName) {
        check(token, actions, "", "vsp.run.action", "run references missing action");
      }
    }
  });

  function check(
    token: Token | undefined,
    known: readonly string[],
    prefix: string,
    code: string,
    message: string,
  ): void {
    const name = token?.text.slice(prefix.length);
    if (token === undefined || name === undefined || known.includes(name)) {
      return;
    }
    const pattern = pascalCasePattern.test(name) ? pascalCasePattern : camelCasePattern;
    const candidates = known.filter((item) => pattern.test(item)).map((item) => prefix + item);
    report(result, token, code, `${message} "${name}".`, suggest(token, token.text, candidates));
  }
}

/**
 * Warns about an `action`, `resource`, or `state` value that no line of the document uses.
 * A document with an error gets none, since a broken line may be the one that uses a name.
 */
function warnUnusedNames(result: ParseResult): void {
  if (result.diagnostics.some((diagnostic) => diagnostic.severity !== "warning")) {
    return;
  }
  const usedActions = new Set<string | undefined>();
  const usedNames = new Set<string>();
  const useWords = (text: string, pattern = /[A-Za-z0-9]+/g): void => {
    for (const word of text.match(pattern) ?? []) {
      usedNames.add(word);
    }
  };
  walkNodes(result.nodes, (node, parent) => {
    const isStep = parent?.keyword === "when" || parent?.keyword === "success";
    if (node.keyword === "form" && parent === undefined) {
      usedActions.add(node.tokens[1]?.text.slice(1));
    } else if (node.keyword === "show" && parent === undefined) {
      const show = readShow(node);
      useWords(show?.form === "position" ? "" : (show?.name.text ?? ""));
    } else if (node.keyword === "disable" && parent === undefined) {
      useWords(readDisabled(node)?.value.text ?? "");
    } else if (node.keyword === "when" && parent === undefined) {
      useWords(readChangedValue(node)?.text ?? "");
    } else if (isStep && node.keyword === "run") {
      usedActions.add(node.args);
    } else if (isStep && ["update", "persist", "invalidate", "do"].includes(node.keyword)) {
      useWords(node.args);
    } else if (parent?.keyword === "input" || parent?.keyword === "output") {
      useWords(node.text);
    } else if (parent?.keyword === "state" || parent?.keyword === "shared") {
      useWords(node.text, /\b[A-Z][A-Za-z0-9]*/g);
    }
  });

  for (const node of result.nodes) {
    const token = node.tokens[0];
    if (node.keyword === "action" && token !== undefined && !usedActions.has(token.text)) {
      reportWarning(
        result,
        token,
        "vsp.action.unused",
        `Nothing runs the action "${token.text}". Submit it with a form, run it with run ${token.text}, or remove it.`,
      );
    } else if (node.keyword === "resource" && token !== undefined && !usedNames.has(token.text)) {
      reportWarning(
        result,
        token,
        "vsp.resource.unused",
        `Nothing uses the resource "${token.text}". Name it in a line such as show or invalidate, or remove it.`,
      );
    } else if (node.keyword === "state") {
      for (const child of node.children) {
        const name = readPropertyName(child);
        if (name !== undefined && !usedNames.has(name)) {
          reportWarning(
            result,
            { line: child.line, column: child.column, length: name.length },
            "vsp.state.unused",
            `Nothing uses the value "${name}". Name it in a line such as show or update, or remove it.`,
          );
        }
      }
    }
  }
}

function validateMatchReferences(result: ParseResult): void {
  for (const form of result.nodes.filter((node) => node.keyword === "form")) {
    const fields = form.children.flatMap((field) => field.tokens[0]?.text ?? []);
    walkNodes(form.children, (node, parent) => {
      const token = node.tokens[0];
      if (
        node.keyword === "match" &&
        parent?.keyword === "validation" &&
        token !== undefined &&
        camelCasePattern.test(node.args) &&
        !fields.includes(token.text)
      ) {
        report(
          result,
          token,
          "vsp.match.field",
          `match references missing field "${token.text}".`,
          suggest(
            token,
            token.text,
            fields.filter((field) => camelCasePattern.test(field)),
          ),
        );
      }
    });
  }
}
