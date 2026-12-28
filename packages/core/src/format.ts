import { completeWordPattern, type ParseResult, type SyntaxNode } from "./document.js";
import { parseViewLayout } from "./layout.js";
import { parseViewSpec } from "./spec.js";

/** Formats a layout document. A document with indentation errors is returned unchanged. */
export function formatViewLayout(source: string): string {
  return formatDocument(source, parseViewLayout(source));
}

/** Formats a spec document; `show` lines and `disable` lines each stay together. A document with indentation errors is returned unchanged. */
export function formatViewSpec(source: string): string {
  return formatDocument(source, parseViewSpec(source));
}

function formatDocument(source: string, result: ParseResult): string {
  if (result.diagnostics.some((diagnostic) => diagnostic.code.startsWith("indent."))) {
    return source;
  }
  const lines: string[] = [];
  for (const [index, node] of result.nodes.entries()) {
    const isGrouped =
      ["show", "disable"].includes(node.keyword) &&
      result.nodes[index - 1]?.keyword === node.keyword;
    if (lines.length > 0 && !isGrouped) {
      lines.push("");
    }
    appendFormattedNode(lines, node);
  }
  return `${lines.join("\n")}\n`;
}

function appendFormattedNode(lines: string[], node: SyntaxNode): void {
  lines.push(`${"  ".repeat(node.indent)}${collapseSpaces(node)}`);
  for (const child of node.children) {
    appendFormattedNode(lines, child);
  }
}

/** Puts one space between the words of a line; a line with an unclosed quote is kept as written. */
function collapseSpaces({ text, keyword, tokens }: SyntaxNode): string {
  const words = [keyword, ...tokens.map((token) => token.text)];
  return words.every((word) => completeWordPattern.test(word)) ? words.join(" ") : text;
}
