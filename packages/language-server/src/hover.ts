import {
  areaWord,
  findAttribute,
  findElement,
  findKeywords,
  walkNodes,
  type SyntaxNode,
} from "@viewspec/core";
import { MarkupKind, type Hover } from "vscode-languageserver/node";
import { describe } from "./completion.js";
import type { DocumentContext, Position } from "./context.js";

/** Explains the element, attribute, or keyword under the cursor. */
export function hover({ kind, result }: DocumentContext, position: Position): Hover | undefined {
  let found: Hover | undefined;
  const parents = new Map<SyntaxNode, SyntaxNode | undefined>();
  walkNodes(result.nodes, (node, parent) => {
    parents.set(node, parent);
    if (node.line !== position.line + 1) {
      return;
    }
    const grandparent = parent === undefined ? undefined : parents.get(parent);
    const parentKeyword =
      grandparent?.keyword === "exception" ? "exceptionCase" : (parent?.keyword ?? "document");
    const column = position.character + 1;
    if (column >= node.column && column < node.column + node.keyword.length) {
      found = toHover(node, node.keyword.length, describeKeyword(kind, node, parentKeyword));
      return;
    }
    const index = node.tokens.findIndex(
      (item) => column >= item.column && column < item.column + item.length,
    );
    const token = node.tokens[index];
    if (token === undefined || token.quoted !== undefined) {
      return;
    }
    const isAreaWord =
      kind === "vsp" &&
      parent === undefined &&
      (node.keyword === "when" || node.keyword === "disable") &&
      token.text === areaWord.name &&
      node.tokens[index - 1]?.quoted !== undefined;
    if (isAreaWord) {
      found = toHover(token, token.length, describe(areaWord, "viewspec"));
      return;
    }
    const name = token.text.split("=")[0] ?? "";
    const isAttribute = findElement(node.keyword)?.attributes.includes(name) === true;
    const summary = kind === "vl" && isAttribute ? findAttribute(name)?.summary : undefined;
    found = toHover(token, token.length, summary);
  });
  return found;
}

function describeKeyword(
  kind: DocumentContext["kind"],
  node: SyntaxNode,
  parentKeyword: string,
): string | undefined {
  if (kind === "vl") {
    const element = findElement(node.keyword);
    return element === undefined ? undefined : describe(element, "viewlayout");
  }
  const keyword = findKeywords(parentKeyword).find(({ name }) => name === node.keyword);
  return keyword === undefined ? undefined : describe(keyword, "viewspec");
}

function toHover(
  { line, column }: { line: number; column: number },
  length: number,
  value: string | undefined,
): Hover | undefined {
  return value === undefined
    ? undefined
    : {
        contents: { kind: MarkupKind.Markdown, value },
        range: {
          start: { line: line - 1, character: column - 1 },
          end: { line: line - 1, character: column - 1 + length },
        },
      };
}
