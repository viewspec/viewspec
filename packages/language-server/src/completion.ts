import {
  areaElements,
  areaWord,
  attributes,
  conditions,
  controlElements,
  disableElements,
  draftViewSpec,
  elements,
  events,
  findAttribute,
  findElement,
  findKeywords,
  layoutTemplates,
  listChoices,
  listDeclarations,
  interactiveElements,
  listTexts,
  listValues,
  quote,
  repeatedElements,
  revealElements,
  screenEvents,
  stepNames,
  textElements,
  toScreenName,
  valueChanges,
  valueTypes,
  type AttributeDefinition,
  type ElementDefinition,
  type KeywordDefinition,
  type SyntaxNode,
} from "@viewspec/core";
import {
  CompletionItemKind,
  InsertTextFormat,
  InsertTextMode,
  MarkupKind,
  type CompletionItem,
} from "vscode-languageserver/node";
import {
  readLinePosition,
  type Ancestor,
  type DocumentContext,
  type LinePosition,
  type Position,
} from "./context.js";

interface Suggestion {
  label: string;
  kind: CompletionItemKind;
  detail?: string;
  documentation?: string;
  /** The inserted text; `label` when absent. */
  text?: string;
  /** Whether `text` has tab stops such as `${1:Label}`. */
  isSnippet?: boolean;
}

/** What the editor can do with a suggestion. */
export interface CompletionSupport {
  snippets: boolean;
  /** Whether the editor indents the lines of plain text; every editor does so for snippets. */
  indentation: boolean;
}

/** Lists what can be written at the cursor. Accepting it replaces the whole word there. */
export function complete(
  document: DocumentContext,
  position: Position,
  support: CompletionSupport,
): CompletionItem[] {
  const line = readLinePosition(document.source, position);
  if (!line.isInString && line.before.endsWith('"')) {
    return [];
  }
  const items =
    document.kind === "vl" ? suggestLayout(document, line) : suggestSpec(document, line);
  const range = {
    start: { line: position.line, character: position.character - line.wordStart.length },
    end: { line: position.line, character: position.character + line.wordEnd.length },
  };
  const indent = line.before.match(/^\s*/)?.[0] ?? "";
  return items.map((item, index) => {
    const text = item.text ?? item.label;
    const isSnippet = item.isSnippet === true && support.snippets;
    const plainText = item.isSnippet === true ? removeTabStops(text) : text;
    return {
      label: item.label,
      kind: item.kind,
      sortText: String(index).padStart(4, "0"),
      filterText: item.label,
      insertTextFormat: isSnippet ? InsertTextFormat.Snippet : InsertTextFormat.PlainText,
      ...(support.indentation ? { insertTextMode: InsertTextMode.adjustIndentation } : {}),
      textEdit: {
        range,
        newText: isSnippet
          ? text
          : support.indentation
            ? plainText
            : plainText.replaceAll("\n", `\n${indent}`),
      },
      ...(item.detail === undefined ? {} : { detail: item.detail }),
      ...(item.documentation === undefined
        ? {}
        : { documentation: { kind: MarkupKind.Markdown, value: item.documentation } }),
    };
  });
}

/** Turns a snippet into plain text for an editor that does not support tab stops. */
function removeTabStops(snippet: string): string {
  return snippet
    .replaceAll(/\$\{\d+\|([^,|]*)[^}]*\}/g, "$1")
    .replaceAll(/\$\{\d+:((?:\\.|[^}\\])*)\}/g, "$1")
    .replaceAll(/(?<!\\)\$\d+/g, "")
    .replaceAll(/\\([\\$}])/g, "$1");
}

/** Writes the reference text of an element, attribute, or keyword as Markdown. */
export function describe(
  { summary, example }: { summary: string; example?: string },
  language: "viewlayout" | "viewspec",
): string {
  return example === undefined ? summary : `${summary}\n\n\`\`\`${language}\n${example}\n\`\`\``;
}

function choices(stop: number, values: readonly string[]): string {
  return `\${${stop}|${values.join(",")}|}`;
}

function escapeSnippet(text: string): string {
  return text.replaceAll(/[\\$}]/g, "\\$&");
}

/** Whether other words follow on the line, so only the word at the cursor should change. */
function hasArguments({ after }: LinePosition): boolean {
  return after.trim() !== "";
}

function hasText(line: string): boolean {
  return /(?:^|\s)"/.test(line);
}

function suggestLayout(document: DocumentContext, line: LinePosition): Suggestion[] {
  const { before, after, ancestors } = line;
  if (line.isInString) {
    return [];
  }
  if (before.trim() === "") {
    const items = suggestElements(document, ancestors[0]);
    return hasArguments(line)
      ? items.map(({ text: _text, isSnippet: _isSnippet, ...item }) => item)
      : items;
  }

  const words = before.trim().split(/\s+/);
  const element = findElement(words[0] ?? "");
  if (element === undefined) {
    return [];
  }
  const attribute = before.match(/(\S+)=$/)?.[1];
  if (attribute !== undefined) {
    const definition = element.attributes.includes(attribute)
      ? findAttribute(attribute)
      : undefined;
    return definition === undefined ? [] : toChoices(listChoices(definition, element));
  }

  const { directions } = element;
  if (directions !== undefined && !directions.includes(words[1] ?? "")) {
    return directions.some((direction) => after.trim().split(/\s+/).includes(direction))
      ? []
      : toChoices(directions);
  }
  if (hasText(after)) {
    return [];
  }
  return element.text === "required" && !hasText(before)
    ? [emptyText(`The text of the ${element.name}.`)]
    : suggestAttributes(element, line);
}

function toChoices(values: readonly string[]): Suggestion[] {
  return values.map((label) => ({ label, kind: CompletionItemKind.EnumMember }));
}

function emptyText(detail: string): Suggestion {
  return { label: '"…"', text: '"$1"', isSnippet: true, kind: CompletionItemKind.Text, detail };
}

function suggestElements(document: DocumentContext, parent: Ancestor | undefined): Suggestion[] {
  if (document.source.trim().split(/\s+/).length <= 1 && parent === undefined) {
    return [...suggestTemplates(document.name), ...suggestLayoutLines(document)];
  }
  if (parent === undefined) {
    return suggestLayoutLines(document);
  }
  return (findElement(parent.words[0] ?? "")?.children ?? []).flatMap((name) => {
    const element = findElement(name);
    return element === undefined ? [] : [suggestElement(element)];
  });
}

function suggestTemplates(name: string): Suggestion[] {
  return layoutTemplates.map((template) => {
    const source = template.write(toScreenName(name));
    return {
      label: `screen: ${template.name}`,
      text: source,
      kind: CompletionItemKind.File,
      detail: template.summary,
      documentation: `\`\`\`viewlayout\n${source}\`\`\``,
    };
  });
}

function suggestLayoutLines(document: DocumentContext): Suggestion[] {
  const lines: Suggestion[] = [
    {
      label: "screen",
      text: writeScreen(document),
      isSnippet: true,
      kind: CompletionItemKind.Keyword,
      documentation: "Names the screen.",
    },
    {
      label: "summary",
      text: 'summary "$1"',
      isSnippet: true,
      kind: CompletionItemKind.Keyword,
      documentation: "Says in one sentence what the screen is for.",
    },
    {
      label: "View",
      kind: CompletionItemKind.Class,
      documentation: describe(findElement("View") ?? { summary: "" }, "viewlayout"),
    },
  ];
  return lines.filter(({ label }) => !document.result.nodes.some((node) => node.keyword === label));
}

function writeScreen({ layouts, name }: DocumentContext): string {
  const screen = layouts[0]?.result.screen || toScreenName(name);
  return `screen "\${1:${escapeSnippet(quote(screen).slice(1, -1))}}"`;
}

function suggestElement(element: ElementDefinition): Suggestion {
  const parts = [
    element.name,
    ...(element.directions === undefined ? [] : [choices(1, element.directions)]),
    ...(element.text === "required" ? ['"$1"'] : []),
  ];
  return {
    label: element.name,
    text: parts.join(" "),
    isSnippet: parts.length > 1,
    kind: CompletionItemKind.Class,
    documentation: describe(element, "viewlayout"),
  };
}

function suggestAttributes(
  element: ElementDefinition,
  { before, after }: LinePosition,
): Suggestion[] {
  const others = `${before} ${after.replace(/^=\S*/, "")}`;
  const names = others
    .replaceAll(/"(?:[^"\\]|\\.)*"/g, '""')
    .split(/\s+/)
    .map((word) => word.split("=")[0]);
  const used = attributes.filter(({ name }) => names.includes(name));
  return element.attributes.flatMap((name) => {
    const definition = findAttribute(name);
    const isUsed = used.some(
      (item) =>
        item.name === name || (item.group !== undefined && item.group === definition?.group),
    );
    if (definition === undefined || isUsed) {
      return [];
    }
    const { text, isSnippet, ...suggestion } = suggestAttribute(definition, element);
    return after.startsWith("=")
      ? [{ ...suggestion, text: name }]
      : [{ ...suggestion, text, isSnippet }];
  });
}

function suggestAttribute(
  definition: AttributeDefinition,
  element: ElementDefinition,
): Required<Omit<Suggestion, "detail">> {
  const { name, summary, value } = definition;
  const written = {
    flag: () => name,
    choice: () => `${name}=${choices(1, listChoices(definition, element))}`,
    integer: () => `${name}=\${1:${value.type === "integer" ? Math.max(value.min, 2) : 1}}`,
    lines: () => `${name}=\${1:${element.name === "TextArea" ? "1-6" : 2}}`,
    ratio: () => `${name}=\${1:16:9}`,
    text: () => `${name}="$1"`,
  }[value.type]();
  return {
    label: value.type === "flag" ? name : `${name}=`,
    text: written,
    isSnippet: value.type !== "flag",
    kind: CompletionItemKind.Property,
    documentation: summary,
  };
}

function suggestSpec(document: DocumentContext, line: LinePosition): Suggestion[] {
  const { before, ancestors } = line;
  if (line.isInString) {
    return suggestTexts(document, before, ancestors).map((label) => ({
      label,
      text: quote(label).slice(1, -1),
      kind: CompletionItemKind.Text,
    }));
  }
  if (before.trim() === "") {
    const items = suggestLines(document, ancestors);
    return hasArguments(line)
      ? items.map(({ text: _text, isSnippet: _isSnippet, ...item }) => item)
      : items;
  }
  if (["state", "shared"].includes(ancestors[0]?.words[0] ?? "")) {
    return hasArguments(line) ? [] : suggestTypes(document, before);
  }
  if (hasArguments(line)) {
    return before.trim() === "when" && hasText(line.after) ? suggestInteractiveElements() : [];
  }
  return suggestArguments(document, before, ancestors);
}

function suggestInteractiveElements(): Suggestion[] {
  return elements
    .filter(({ name }) => interactiveElements.has(name))
    .map(({ name, summary }) => ({
      label: name,
      kind: CompletionItemKind.Class,
      documentation: summary,
    }));
}

/** Whether the cursor is where the area after `in` is written. */
function isAtArea(before: string): boolean {
  return /^\s*(?:when|disable)\s.*"\s+in\s+"?$/.test(before);
}

/** Lists the area names that have every text written on the line, each in one of the layouts. */
function suggestAreas({ layouts }: DocumentContext, before: string): string[] {
  const [keyword, element = ""] = before.trim().split(/\s+/);
  const named = interactiveElements.has(element) ? [element] : interactiveElements;
  const names = keyword === "disable" ? disableElements : named;
  const written = before.match(/"(?:[^"\\]|\\.)*"/g) ?? [];
  const areas = new Set(layouts.flatMap(({ result }) => listTexts(result, areaElements)));
  return [...areas].filter((area) => {
    const texts = layouts.flatMap(({ result }) => listTexts(result, names, area).map(quote));
    return written.every((text) => texts.includes(text));
  });
}

/** Offers `in` when there is an area to write after it. */
function suggestAreaWord(document: DocumentContext, before: string): Suggestion[] {
  const { name: label, summary: documentation } = areaWord;
  return suggestAreas(document, before).length === 0
    ? []
    : [{ label, documentation, kind: CompletionItemKind.Keyword }];
}

/** Lists the texts of the layout that the quoted argument of this line can name. */
function suggestTexts(document: DocumentContext, before: string, ancestors: Ancestor[]): string[] {
  if (isAtArea(before)) {
    return suggestAreas(document, before);
  }
  const { layouts } = document;
  const [keyword = "", element = ""] = before.trim().split(/\s+/);
  const listLayoutTexts = (names: Iterable<string>): string[] => [
    ...new Set(layouts.flatMap(({ result }) => listTexts(result, names))),
  ];
  if (keyword === "label" && ancestors[0]?.words[0] === "field") {
    return listLayoutTexts(controlElements).filter((text) => text !== "");
  }
  if (keyword === "disable") {
    return /"\s+when\s/.test(before) ? [] : listLayoutTexts(disableElements);
  }
  if (keyword === "when") {
    return listLayoutTexts(interactiveElements.has(element) ? [element] : interactiveElements);
  }
  if (keyword === "show" && /"\s+when\s+"?$/.test(before)) {
    return listLayoutTexts(interactiveElements);
  }
  if (keyword === "show") {
    return listLayoutTexts(element === "each" ? repeatedElements : textElements);
  }
  const isFreeWords = keyword === "do" || !stepNames.includes(keyword);
  if (["when", "success"].includes(ancestors[0]?.words[0] ?? "") && isFreeWords) {
    return listLayoutTexts(textElements);
  }
  return listLayoutTexts(revealElements.get(keyword) ?? []);
}

function suggestLines(document: DocumentContext, ancestors: Ancestor[]): Suggestion[] {
  const [parent, grandparent, form] = ancestors;
  const parentKeyword = parent?.words[0] ?? "document";
  if (parent === undefined && document.source.trim().split(/\s+/).length <= 1) {
    return [...suggestDraft(document), ...suggestKeywords(document, "document")];
  }
  if (["state", "shared"].includes(parentKeyword)) {
    return [
      {
        label: "name: type",
        text: `\${1:name}: ${choices(2, valueTypes)}`,
        isSnippet: true,
        kind: CompletionItemKind.Variable,
        documentation: "A value and what it holds, such as `coupon: optional text`.",
      },
    ];
  }
  if (["input", "output"].includes(parentKeyword)) {
    const action = grandparent?.words[1];
    return parentKeyword === "input" ? suggestNames(fieldsOf(document, action), "Field") : [];
  }
  if (grandparent?.words[0] === "exception" && form !== undefined) {
    return suggestKeywords(document, "exceptionCase");
  }
  return suggestKeywords(document, parentKeyword, parent);
}

function suggestDraft({ layouts: [layout] }: DocumentContext): Suggestion[] {
  if (layout === undefined || layout.result.diagnostics.length > 0) {
    return [];
  }
  const source = draftViewSpec(layout.result);
  return [
    {
      label: `screen: draft from ${layout.fileName}`,
      text: source,
      kind: CompletionItemKind.File,
      detail: "Forms and interactions for the layout next to this file.",
      documentation: `\`\`\`viewspec\n${source}\`\`\``,
    },
  ];
}

function suggestKeywords(
  document: DocumentContext,
  parent: string,
  parentLine?: Ancestor,
): Suggestion[] {
  const siblings =
    parentLine === undefined
      ? document.result.nodes
      : (findNode(document.result.nodes, parentLine.line + 1)?.children ?? []);
  return findKeywords(parent)
    .filter(
      ({ name, repeats }) =>
        repeats !== undefined || !siblings.some((node) => node.keyword === name),
    )
    .map((keyword) => ({
      label: keyword.name,
      text: writeKeyword(keyword, document),
      isSnippet: keyword.argument.type !== "none" || findKeywords(keyword.name).length > 0,
      kind: CompletionItemKind.Keyword,
      documentation: describe(keyword, "viewspec"),
    }));
}

function writeKeyword({ name, argument }: KeywordDefinition, document: DocumentContext): string {
  if (name === "screen") {
    return writeScreen(document);
  }
  if (name === "field") {
    return `field \${1:name}\n  label "$2"`;
  }
  switch (argument.type) {
    case "none":
      return name;
    case "text":
      return `${name} "$1"`;
    case "number":
    case "count":
      return `${name} \${1:1}`;
    case "camelName":
      return `${name} \${1:name}`;
    case "pascalName":
      return `${name} \${1:Name}`;
    case "form":
      return `${name} \${1:FormName} @\${2:actionName}`;
    case "when":
      return `${name} "$1" \${2|${events.map((event) => event.name).join(",")}|}\n  $3`;
    case "show":
      return `${name} \${1:name} in "$2"`;
    case "disable":
      return `${name} "$1" when \${2:name} is \${3|${conditions.join(",")}|}`;
    case "update":
      return `${name} \${1:name}`;
    case "words":
      return `${name} $1`;
    case "choice":
      return `${name} ${choices(1, argument.values)}`;
  }
}

function suggestArguments(
  document: DocumentContext,
  before: string,
  ancestors: Ancestor[],
): Suggestion[] {
  const { nodes } = document.result;
  const words = before.trim().split(/\s+/);
  const [keyword = ""] = words;
  const parent = ancestors[0]?.words[0] ?? "document";
  const argument = findKeywords(parent).find(({ name }) => name === keyword)?.argument;

  switch (argument?.type) {
    case undefined:
      return [];
    case "choice":
      return words.length === 1 ? toChoices(argument.values) : [];
    case "text":
      return hasText(before) ? [] : suggestQuoted(suggestTexts(document, before, ancestors));
    case "when":
      return suggestWhen(document, before, ancestors);
    case "show":
    case "disable":
      return suggestShowOrDisable(document, before, ancestors);
    case "form":
      return words.length === 1 || /\s@\S+\s/.test(before) ? [] : suggestActions(nodes);
    default:
      return words.length === 1 ? suggestReferences(document, keyword, ancestors) : [];
  }
}

function suggestWhen(
  document: DocumentContext,
  before: string,
  ancestors: Ancestor[],
): Suggestion[] {
  const texts = (): Suggestion[] => suggestQuoted(suggestTexts(document, before, ancestors));
  if (!hasText(before)) {
    return suggestWhenSubject(document, before, texts);
  }
  if (isAtArea(before) || /"\s*(?:,|(?:,\s*)?\bor)\s+$/.test(before)) {
    return texts();
  }
  const written = before.match(/"\s+([^"]*)$/)?.[1] ?? "";
  const isNarrowed = /"\s+in\s+"/.test(before);
  return [
    ...suggestRest(written, events),
    ...(written === "" && !isNarrowed ? suggestAreaWord(document, before) : []),
  ];
}

/** Completes a `when` line before any label: what it is about. */
function suggestWhenSubject(
  { result }: DocumentContext,
  before: string,
  texts: () => Suggestion[],
): Suggestion[] {
  const written = before
    .trimStart()
    .replace(/^when\s+/, "")
    .replaceAll(/\s+/g, " ");
  const [, first, rest = ""] = written.match(/^(\S+)\s+(.*)$/) ?? [];
  const changes = valueChanges.map((name) => ({ name }));
  if (first === undefined) {
    return [
      ...texts(),
      ...suggestInteractiveElements(),
      ...suggestRest("", screenEvents),
      ...suggestNames(listValues(result), "State"),
      ...suggestNames(listDeclarations(result, "resource"), "Resource"),
    ];
  }
  if (interactiveElements.has(first)) {
    const isValue = [...listValues(result), ...listDeclarations(result, "resource")].includes(
      first,
    );
    return [
      ...(rest.startsWith("becomes") ? [] : texts()),
      ...(isValue ? suggestRest(rest, changes) : []),
    ];
  }
  const screen = suggestRest(written, screenEvents);
  return screen.length > 0 ? screen : suggestRest(rest, changes);
}

/** Lists what is left of the phrases that start with the words before the cursor. */
function suggestRest(
  written: string,
  phrases: ReadonlyArray<{ name: string; summary?: string }>,
): Suggestion[] {
  return phrases
    .filter(({ name }) => name.startsWith(written))
    .map(({ name, summary }) => ({
      label: name.slice(written.length),
      kind: CompletionItemKind.EnumMember,
      ...(summary === undefined ? {} : { documentation: summary }),
    }));
}

function suggestShowOrDisable(
  document: DocumentContext,
  before: string,
  ancestors: Ancestor[],
): Suggestion[] {
  const { result } = document;
  const names = [
    ...suggestNames(listValues(result), "State"),
    ...suggestNames(listDeclarations(result, "resource"), "Resource"),
  ];
  const texts = (): Suggestion[] => suggestQuoted(suggestTexts(document, before, ancestors));
  const words = (...labels: string[]): Suggestion[] =>
    labels.map((label) => ({ label, kind: CompletionItemKind.Keyword }));
  const line = before
    .trimStart()
    .replaceAll(/"(?:[^"\\]|\\.)*"/g, '""')
    .replaceAll(/\s+/g, " ");
  const unnarrowed = line.replace(/^disable "" in "" /, 'disable "" ');
  const [, keyword, subject, written = ""] =
    unnarrowed.match(/^(show|disable) "" when (""|[^"\s]+) (.*)$/) ?? [];
  if (subject !== undefined) {
    const scrolls =
      keyword === "show"
        ? ["is at the end", "is not at the end", "is at the start", "is not at the start"]
        : [];
    const phrases = subject === '""' ? scrolls : conditions.map((condition) => `is ${condition}`);
    return suggestRest(
      written,
      phrases.map((name) => ({ name })),
    );
  }
  const next: Array<[RegExp, () => Suggestion[]]> = [
    [/^show $/, () => [...names, ...words("each item in"), ...texts()]],
    [/^disable $/, texts],
    [/^show "" $/, () => words("when")],
    [
      /^disable "" $/,
      () => [...words("when"), ...(unnarrowed === line ? suggestAreaWord(document, before) : [])],
    ],
    [/^disable "" in $/, texts],
    [/^disable "" when $/, () => names],
    [/^show "" when $/, () => [...names, ...texts()]],
    [/^show each item in $/, () => names],
    [/^show each item in \S+ $/, () => words("like the samples in")],
    [/^show each item in \S+ like the samples in $/, texts],
    [/^show \S+ in $/, texts],
    [/^show (?!each |"")\S+ $/, () => words("in")],
  ];
  return next.find(([pattern]) => pattern.test(unnarrowed))?.[1]() ?? [];
}

function suggestTypes({ result }: DocumentContext, before: string): Suggestion[] {
  const type = before.match(/:\s+(.*)$/)?.[1];
  if (type === undefined) {
    return [];
  }
  const words = type.trim();
  const prefixes = new Map([
    ["", ["optional", "list of"]],
    ["optional", ["list of"]],
  ]).get(words);
  if (prefixes === undefined && !/^(?:optional )?list of$/.test(words)) {
    return [];
  }
  return [
    ...toChoices([...valueTypes, ...(prefixes ?? [])]),
    ...suggestNames(listDeclarations(result, "resource"), "Resource"),
  ];
}

function suggestQuoted(texts: string[]): Suggestion[] {
  return texts
    .filter((text) => text !== "")
    .map((text) => ({ label: quote(text), kind: CompletionItemKind.Text }));
}

function suggestActions(nodes: readonly SyntaxNode[]): Suggestion[] {
  return nodes
    .filter((node) => node.keyword === "action" && node.args !== "")
    .map((node) => ({ label: `@${node.args}`, kind: CompletionItemKind.Function }));
}

function suggestNames(names: string[], detail: string): Suggestion[] {
  return names.map((label) => ({ label, kind: CompletionItemKind.Variable, detail }));
}

function suggestReferences(
  document: DocumentContext,
  keyword: string,
  ancestors: Ancestor[],
): Suggestion[] {
  const { result } = document;
  if (keyword === "update") {
    return suggestNames(listValues(result), "State");
  }
  if (keyword === "run") {
    return suggestNames(listDeclarations(result, "action"), "Action");
  }
  if (keyword === "invalidate") {
    return suggestNames(listDeclarations(result, "resource"), "Resource");
  }
  if (keyword === "persist") {
    const action = findNode(result.nodes, (ancestors[1]?.line ?? -1) + 1);
    const output = action?.children.find((node) => node.keyword === "output");
    return suggestNames(output?.children.map((node) => node.text) ?? [], "Output");
  }
  if (keyword === "match") {
    const field = ancestors[1]?.words[1];
    const form = findNode(result.nodes, (ancestors[2]?.line ?? -1) + 1);
    return suggestNames(
      listFields(form).filter((name) => name !== field),
      "Field",
    );
  }
  return [];
}

function fieldsOf({ result }: DocumentContext, action: string | undefined): string[] {
  return result.nodes
    .filter((node) => node.keyword === "form" && node.tokens[1]?.text === `@${action}`)
    .flatMap(listFields);
}

function listFields(form: SyntaxNode | undefined): string[] {
  return (form?.children ?? []).flatMap((node) => node.tokens[0]?.text ?? []);
}

function findNode(nodes: readonly SyntaxNode[], line: number): SyntaxNode | undefined {
  for (const node of nodes) {
    const found = node.line === line ? node : findNode(node.children, line);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}
