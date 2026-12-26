import type { Diagnostic, DocumentKind, ParseResult } from "@viewspec/core";

/** Everything a feature needs to know about the open document. */
export interface DocumentContext {
  kind: DocumentKind;
  source: string;
  result: ParseResult;
  /** The mistakes in the document, including labels that its layout does not have. */
  problems: Diagnostic[];
  /** The file name without its extension; `screen` for an unsaved document. */
  name: string;
  /** The layout named by `uses`; absent for a layout document or a missing file. */
  layout?: ParseResult;
  /** The layout with the same file name, for a spec document that has no `uses` yet. */
  sibling?: { uses: string; layout: ParseResult };
  /** Relative paths of the layout documents next to this one. */
  nearbyLayouts: string[];
}

export interface Position {
  line: number;
  character: number;
}

/** A line, split around the word or the string content that the cursor is in. */
export interface LinePosition {
  before: string;
  /** The part of the word left of the cursor. */
  wordStart: string;
  /** The part of the word right of the cursor. */
  wordEnd: string;
  after: string;
  /** Whether the word is the content of a double-quoted string. */
  isInString: boolean;
  /** The lines that contain this one, from the nearest to the top level. */
  ancestors: Ancestor[];
}

export interface Ancestor {
  line: number;
  words: string[];
}

const openStringPattern = /^(?:[^"]|"(?:[^"\\]|\\.)*")*"((?:[^"\\]|\\.)*\\?)$/;

/** Reads the line around the cursor from the text, because a half-typed line has no syntax node. */
export function readLinePosition(source: string, position: Position): LinePosition {
  const lines = source.split(/\r\n?|\n/);
  const text = lines[position.line] ?? "";
  const left = text.slice(0, position.character);
  const right = text.slice(position.character);
  const content = left.match(openStringPattern)?.[1];
  const wordStart = content ?? left.match(/[^\s"=]*$/)?.[0] ?? "";
  const wordEnd =
    right.match(content === undefined ? /^[^\s"=]*/ : /^(?:[^"\\]|\\.)*(?=")/)?.[0] ?? "";
  return {
    before: left.slice(0, left.length - wordStart.length),
    wordStart,
    wordEnd,
    after: right.slice(wordEnd.length),
    isInString: content !== undefined,
    ancestors: findAncestors(
      lines,
      position.line,
      (text.trim() === "" ? left : text).search(/\S|$/),
    ),
  };
}

function findAncestors(lines: string[], start: number, startIndent: number): Ancestor[] {
  const ancestors: Ancestor[] = [];
  let indent = startIndent;
  for (let line = start - 1; line >= 0 && indent > 0; line -= 1) {
    const candidate = lines[line] ?? "";
    const candidateIndent = candidate.search(/\S|$/);
    if (candidate.trim() !== "" && candidateIndent < indent) {
      ancestors.push({ line, words: candidate.trim().split(/\s+/) });
      indent = candidateIndent;
    }
  }
  return ancestors;
}
