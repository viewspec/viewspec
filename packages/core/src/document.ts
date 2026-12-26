import { closest } from "./similarity.js";

export type DocumentKind = "vl" | "vsp";

/** A one-line range. `line` and `column` start at 1. */
export interface Range {
  line: number;
  column: number;
  length: number;
}

/** A one-line replacement that resolves a diagnostic. */
export interface Fix extends Range {
  title: string;
  text: string;
  /** Applying the fix deletes line `line` and its line break; `text` is empty. */
  removesLine?: true;
}

export interface Diagnostic extends Range {
  code: string;
  message: string;
  /** Present when the document is still valid; a diagnostic without it is an error. */
  severity?: "warning";
  fix?: Fix;
}

/** A word or a double-quoted string on a line, after the keyword. */
export interface Token extends Range {
  text: string;
  /** The content of a double-quoted string; absent for any other word. */
  quoted?: string;
}

export interface SyntaxNode extends Range {
  indent: number;
  text: string;
  keyword: string;
  args: string;
  tokens: Token[];
  children: SyntaxNode[];
}

export interface ParseResult {
  kind: DocumentKind;
  screen?: string;
  summary?: string;
  uses?: string;
  nodes: SyntaxNode[];
  diagnostics: Diagnostic[];
}

const tokenPattern = /(?:[^\s"]|"(?:[^"\\]|\\.)*(?:"|\\?$))+/gs;
const quotedPattern = /^"((?:[^"\\]|\\.)*)"$/;
/** Matches a word whose double-quoted strings are all closed. */
export const completeWordPattern = /^(?:[^"]|"(?:[^"\\]|\\.)*")*$/;
/** A text that is not empty, or an attribute with any text. */
const textArgumentPattern = /^(?:"(?!"$)|[\w-]+=")(?:[^"\\]|\\.)*"$/;

export function parseIndentedDocument(source: string, kind: DocumentKind): ParseResult {
  const result: ParseResult = { kind, nodes: [], diagnostics: [] };
  const ancestors: SyntaxNode[] = [];
  const lines = source.replace(/^\ufeff/, "").split(/\r\n?|\n/);

  for (const [index, rawLine] of lines.entries()) {
    if (rawLine.trim() === "") {
      continue;
    }
    const node = parseLine(rawLine, index + 1);
    checkIndentation(result, rawLine, node);

    while ((ancestors.at(-1)?.indent ?? -1) >= node.indent) {
      ancestors.pop();
    }
    const parent = ancestors.at(-1);
    if (node.indent > (parent?.indent ?? -1) + 1) {
      report(
        result,
        node,
        "indent.jump",
        "Indentation cannot jump more than one level deeper than its parent.",
      );
    }
    (parent?.children ?? result.nodes).push(node);
    ancestors.push(node);
  }

  for (const name of ["screen", "summary", "uses"] as const) {
    const value = readText(result.nodes.find((node) => node.keyword === name));
    if (value !== undefined) {
      result[name] = value;
    }
  }
  return result;
}

function parseLine(rawLine: string, line: number): SyntaxNode {
  const leading = rawLine.match(/^\s*/)?.[0] ?? "";
  const text = rawLine.trim();
  const column = leading.length + 1;
  const [keywordToken, ...tokens] = [...text.matchAll(tokenPattern)].map((match): Token => {
    const quoted = unquote(match[0]);
    return {
      line,
      column: column + match.index,
      length: match[0].length,
      text: match[0],
      ...(quoted === undefined ? {} : { quoted }),
    };
  });
  const keyword = keywordToken?.text ?? "";
  return {
    line,
    column,
    length: text.length,
    indent: Math.floor(leading.replaceAll(/[\t\u3000]/g, "  ").length / 2),
    text,
    keyword,
    args: text.slice(keyword.length).trim(),
    tokens,
    children: [],
  };
}

function checkIndentation(result: ParseResult, rawLine: string, node: SyntaxNode): void {
  const leading = rawLine.slice(0, node.column - 1);
  if (/[^ ]/.test(leading)) {
    const range = { line: node.line, column: 1, length: leading.length };
    const hasTab = leading.includes("\t");
    report(
      result,
      range,
      hasTab ? "indent.tabs" : "indent.character",
      `${hasTab ? "Tabs" : "Special spaces"} are not allowed; use two spaces per indentation level.`,
      { ...range, title: "Indent with spaces", text: "  ".repeat(node.indent) },
    );
    return;
  }
  const tabIndex = rawLine.indexOf("\t");
  if (tabIndex !== -1) {
    const range = { line: node.line, column: tabIndex + 1, length: 1 };
    report(result, range, "indent.tabs", "Tabs are not allowed; use a space.", {
      ...range,
      title: "Replace the tab with a space",
      text: " ",
    });
    return;
  }
  if ((node.column - 1) % 2 !== 0) {
    report(
      result,
      { line: node.line, column: 1, length: node.column - 1 },
      "indent.width",
      "Indentation must use multiples of two spaces.",
    );
  }
}

export function report(
  result: ParseResult,
  { line, column, length }: Range,
  code: string,
  message: string,
  fix?: Fix,
): void {
  result.diagnostics.push({
    code,
    message,
    line,
    column,
    length,
    ...(fix === undefined ? {} : { fix }),
  });
}

/**
 * Reports a string that is never closed. Returns whether one was found.
 * `nextArgument` matches what can follow the string on this line, so the fix
 * does not turn it into text.
 */
export function reportUnterminated(
  result: ParseResult,
  node: SyntaxNode,
  nextArgument?: RegExp,
): boolean {
  const token = node.tokens.find((item) => !completeWordPattern.test(item.text));
  if (token === undefined) {
    return false;
  }
  report(
    result,
    token,
    "string.unterminated",
    'The closing " is missing.',
    closeString(token, nextArgument),
  );
  return true;
}

/** Closes a string before the next argument on the line, when that gives a complete text. */
function closeString(token: Token, nextArgument?: RegExp): Fix | undefined {
  const end = nextArgument === undefined ? -1 : token.text.search(nextArgument);
  const offset = end === -1 ? token.length : end;
  const closed = `${token.text.slice(0, offset)}"`;
  return textArgumentPattern.test(closed) &&
    completeWordPattern.test(closed + token.text.slice(offset))
    ? {
        line: token.line,
        column: token.column + offset,
        length: 0,
        title: 'Add the closing "',
        text: '"',
      }
    : undefined;
}

export function reportMissingText(
  result: ParseResult,
  node: SyntaxNode,
  code: string,
  message: string,
  unquoted: readonly Token[] = node.tokens,
): void {
  const first = unquoted[0];
  const last = unquoted.at(-1);
  if (
    first === undefined ||
    last === undefined ||
    unquoted.some((token) => token.text.includes('"'))
  ) {
    report(result, node, code, message);
    return;
  }
  const range = {
    line: node.line,
    column: first.column,
    length: last.column + last.length - first.column,
  };
  const start = first.column - node.column;
  const text = `"${node.text.slice(start, start + range.length)}"`;
  report(
    result,
    range,
    code,
    message,
    unquote(text) === undefined ? undefined : replaceWith(range, text),
  );
}

/** Reports a problem that does not make the document invalid. */
export function reportWarning(...parameters: Parameters<typeof report>): void {
  report(...parameters);
  const last = parameters[0].diagnostics.at(-1);
  if (last !== undefined) {
    last.severity = "warning";
  }
}

export function replaceWith({ line, column, length }: Range, text: string): Fix {
  return { line, column, length, title: `Change to ${text}`, text };
}

/** Builds a replacement with the most similar candidate, when one is similar enough. */
export function suggest(range: Range, word: string, candidates: Iterable<string>): Fix | undefined {
  const text = closest(word, candidates);
  return text === undefined ? undefined : replaceWith(range, text);
}

export function keywordRange(node: SyntaxNode): Range {
  return { line: node.line, column: node.column, length: node.keyword.length };
}

/** Reads the content of a double-quoted string; `undefined` for any other text. */
export function unquote(text: string): string | undefined {
  return text.match(quotedPattern)?.[1]?.replaceAll('\\"', '"');
}

/** Reads the value of a line whose only argument is a double-quoted string. */
export function readText(node: SyntaxNode | undefined): string | undefined {
  return node?.tokens.length === 1 ? node.tokens[0]?.quoted : undefined;
}

export function quote(value: string): string {
  return `"${value.replaceAll('"', '\\"')}"`;
}

/** Reports the lines after the first one that `readKey` gives the same key. */
export function reportDuplicates(
  result: ParseResult,
  nodes: readonly SyntaxNode[],
  readKey: (node: SyntaxNode) => string | undefined,
): void {
  const seen = new Set<string>();
  for (const node of nodes) {
    const key = readKey(node);
    if (key !== undefined && seen.has(key)) {
      report(
        result,
        node,
        `${result.kind}.keyword.duplicate`,
        `"${key}" is already written above; keep one of them.`,
      );
    }
    seen.add(key ?? "");
  }
}

export function requireTopLevelText(result: ParseResult, keyword: string): void {
  if (!result.nodes.some((node) => node.keyword === keyword)) {
    report(
      result,
      { line: 1, column: 1, length: 0 },
      `${result.kind}.${keyword}.required`,
      `${keyword} is required.`,
    );
  }
}

export function walkNodes(
  nodes: readonly SyntaxNode[],
  visit: (node: SyntaxNode, parent: SyntaxNode | undefined) => void,
  parent?: SyntaxNode,
): void {
  for (const node of nodes) {
    visit(node, parent);
    walkNodes(node.children, visit, node);
  }
}
