import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatViewLayout, formatViewSpec, parseViewLayout, parseViewSpec } from "./index.js";
import type { ParseResult, SyntaxNode } from "./index.js";

describe.each([
  {
    format: formatViewLayout,
    name: "formatViewLayout",
    source: 'screen  "A"\n\nView\n  Stack  row    gap=md\n    Text "a  b"\n',
    expected: 'screen "A"\n\nView\n  Stack row gap=md\n    Text "a  b"\n',
  },
  {
    format: formatViewSpec,
    name: "formatViewSpec",
    source: 'screen  "A"\n\nwhen  "Help   me"    is  pressed\n  do   copy    the  code\n',
    expected: 'screen "A"\n\nwhen "Help   me" is pressed\n  do copy the code\n',
  },
  {
    format: formatViewSpec,
    name: "formatViewSpec of when lines about the screen or a value",
    source:
      'screen "A"\n\nwhen  the   screen opens\n  do  stop\n\nwhen Trips  becomes   not empty\n  do  stop\n',
    expected:
      'screen "A"\n\nwhen the screen opens\n  do stop\n\nwhen Trips becomes not empty\n  do stop\n',
  },
  {
    format: formatViewSpec,
    name: "formatViewSpec of disable lines next to show lines",
    source:
      'screen "A"\n\nshow "None" when Items is empty\ndisable  "Pay"   when Items  is   empty\n\ndisable "Clear" when Items is empty\n',
    expected:
      'screen "A"\n\nshow "None" when Items is empty\n\ndisable "Pay" when Items is empty\ndisable "Clear" when Items is empty\n',
  },
  {
    format: formatViewSpec,
    name: "formatViewSpec of lines with in",
    source:
      'screen "A"\n\nwhen  "Cancel"   or  "Close"  in   "Edit  order" is  pressed\n  close  "Edit  order"\n\ndisable  "Cancel"  in  "Edit  order"   when isSaving is  true\n',
    expected:
      'screen "A"\n\nwhen "Cancel" or "Close" in "Edit  order" is pressed\n  close "Edit  order"\n\ndisable "Cancel" in "Edit  order" when isSaving is true\n',
  },
])("$name spaces inside a line", ({ format, source, expected }) => {
  it("collapses several spaces to one and keeps indentation and quoted text", () => {
    expect(format(source)).toBe(expected);
  });

  it("changes nothing when the result is formatted again", () => {
    expect(format(expected)).toBe(expected);
  });
});

describe.each([
  { format: formatViewLayout, name: "formatViewLayout" },
  { format: formatViewSpec, name: "formatViewSpec" },
])("$name quoted strings", ({ format }) => {
  it.each([
    ["an escaped quote", 'Text   "say  \\"a  b\\"  now"    end', 'Text "say  \\"a  b\\"  now" end'],
    [
      "a quoted attribute value",
      'Input  "Email"   placeholder="you  at  work"    required',
      'Input "Email" placeholder="you  at  work" required',
    ],
  ])("keeps the spaces inside a string with %s", (_, line, expected) => {
    expect(format(`View\n  ${line}\n`)).toBe(`View\n  ${expected}\n`);
  });

  it("leaves a line with an unclosed quote unchanged and collapses the other lines", () => {
    expect(format('View\n  Stack   row\n    Text   "a    b\n    Text   "c  d"\n')).toBe(
      'View\n  Stack row\n    Text   "a    b\n    Text "c  d"\n',
    );
  });

  it("keeps an unclosed line byte for byte when a backslash precedes U+2028", () => {
    const source = 'View\n  Text "a\\\u2028b\n';

    expect(format(source)).toBe(source);
  });
});

/** Doubles each space between two words that is outside quotes, leaving indentation alone. */
function doubleSpaces(source: string): string {
  return source
    .split("\n")
    .map((line) =>
      line.replaceAll(/"(?:[^"\\]|\\.)*"| /g, (match, index: number) =>
        match === " " && line.slice(0, index).trim() !== "" ? "  " : match,
      ),
    )
    .join("\n");
}

function summarize(result: ParseResult) {
  const readNode = ({ keyword, tokens, children }: SyntaxNode): object => ({
    keyword,
    tokens: tokens.map((token) => token.text),
    children: children.map(readNode),
  });
  return {
    screen: result.screen,
    nodes: result.nodes.map(readNode),
  };
}

const examples = fileURLToPath(new URL("../../../examples/", import.meta.url));

describe.each([
  { extension: "vl", format: formatViewLayout, parse: parseViewLayout },
  { extension: "vsp", format: formatViewSpec, parse: parseViewSpec },
])("every .$extension example with doubled spaces", ({ extension, format, parse }) => {
  const files = globSync(`**/*.${extension}`, { cwd: examples });

  it("finds the examples", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)("%s is formatted back to the original", (file) => {
    const original = readFileSync(resolve(examples, file), "utf8");
    const spaced = doubleSpaces(original);
    expect(spaced).not.toBe(original);

    const formatted = format(spaced);

    expect(formatted).toBe(original);
    expect(format(formatted)).toBe(formatted);
    expect(summarize(parse(formatted))).toEqual(summarize(parse(spaced)));
  });
});
