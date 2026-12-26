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
])("$name spaces inside a line", ({ format, source, expected }) => {
  it("collapses several spaces to one and keeps indentation and quoted text", () => {
    expect(format(source)).toBe(expected);
  });

  it("changes nothing when the result is formatted again", () => {
    const formatted = format(source);

    expect(formatted).toBe(expected);
    expect(format(formatted)).toBe(formatted);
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
});

/** Doubles each space between two words that is outside quotes, leaving indentation alone. */
function doubleSpaces(source: string): string {
  return source
    .split("\n")
    .map((line) => {
      let result = "";
      let quoted = false;
      for (let index = 0; index < line.length; index += 1) {
        const character = line.charAt(index);
        if (quoted && character === "\\") {
          result += line.slice(index, index + 2);
          index += 1;
          continue;
        }
        if (character === '"') {
          quoted = !quoted;
        }
        const betweenWords =
          !quoted &&
          character === " " &&
          result.trim() !== "" &&
          line.slice(index + 1).trim() !== "";
        result += betweenWords ? "  " : character;
      }
      return result;
    })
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
    uses: result.uses,
    nodes: result.nodes.map(readNode),
    codes: result.diagnostics.map((diagnostic) => diagnostic.code),
  };
}

const examples = fileURLToPath(new URL("../../../examples/", import.meta.url));

describe.each([
  { extension: "vl", format: formatViewLayout, parse: parseViewLayout },
  { extension: "vsp", format: formatViewSpec, parse: parseViewSpec },
])("every .$extension example with doubled spaces", ({ extension, format, parse }) => {
  const files = globSync(`**/*.${extension}`, { cwd: examples });

  it("finds the examples", () => {
    expect(files.length).toBeGreaterThanOrEqual(100);
  });

  it.each(files)("%s is formatted back to the original", (file) => {
    const original = readFileSync(resolve(examples, file), "utf8");
    const spaced = doubleSpaces(original);
    expect(spaced).not.toBe(original);

    const formatted = format(spaced);

    expect(formatted).toBe(original);
    expect(format(formatted)).toBe(formatted);
    expect(summarize(parse(formatted))).toEqual(summarize(parse(original)));
  });
});
