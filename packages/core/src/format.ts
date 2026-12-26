import type { ParseResult, SyntaxNode } from "./document.js";
import { parseViewLayout } from "./layout.js";
import { parseViewSpec } from "./spec.js";

/** Formats a layout document. A document with indentation errors is returned unchanged. */
export function formatViewLayout(source: string): string {
  return formatDocument(source, parseViewLayout(source));
}

/** Formats a spec document; `show` lines stay together. A document with indentation errors is returned unchanged. */
export function formatViewSpec(source: string): string {
  return formatDocument(source, parseViewSpec(source));
}

function formatDocument(source: string, result: ParseResult): string {
  if (result.diagnostics.some((diagnostic) => diagnostic.code.startsWith("indent."))) {
    return source;
  }
  const lines: string[] = [];
  for (const [index, node] of result.nodes.entries()) {
    const isGrouped = node.keyword === "show" && result.nodes[index - 1]?.keyword === "show";
    if (lines.length > 0 && !isGrouped) {
      lines.push("");
    }
    appendFormattedNode(lines, node);
  }
  return `${lines.join("\n")}\n`;
}

function appendFormattedNode(lines: string[], node: SyntaxNode): void {
  lines.push(`${"  ".repeat(node.indent)}${node.text}`);
  for (const child of node.children) {
    appendFormattedNode(lines, child);
  }
}
