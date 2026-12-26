import { readFileSync } from "node:fs";
import { elements, keywords } from "@viewspec/core";
import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");

/** Lines that usually stand alone, although other lines can follow inside them. */
const usuallyAlone = ["Button", "Link", "Option", "Input", "TextArea"];

const layoutParents = elements
  .filter(({ children }) => children.length > 0)
  .map(({ name }) => name)
  .filter((name) => !usuallyAlone.includes(name));

const specParents = [
  ...keywords.flatMap(({ parents }) => parents),
  "state",
  "shared",
  "input",
  "output",
  "exception",
].filter((name) => !["document", "exceptionCase", ...usuallyAlone].includes(name));

const sorted = (names: Iterable<string>): string[] => [...new Set(names)].sort();

describe("files of the VS Code extension", () => {
  it.each(["viewlayout", "viewspec"])("include the shared %s grammar", (id) => {
    const file = `syntaxes/${id}.tmLanguage.json`;
    expect(read(`../${file}`)).toBe(read(`../../../grammars/textmate/${file}`));
  });
});

describe("indentation after a line that contains others", () => {
  const readEnterRule = (): string => {
    const { onEnterRules } = JSON.parse(read("../language-configuration.json")) as {
      onEnterRules: Array<{ beforeText: string }>;
    };
    return onEnterRules[0]?.beforeText ?? "";
  };

  it("covers the same lines in VS Code", () => {
    const names = readEnterRule()
      .match(/\(([^)]*)\)/)?.[1]
      ?.split("|");
    expect(sorted(names ?? [])).toEqual(sorted([...layoutParents, ...specParents]));
  });

  it("does not take a longer name for one of them", () => {
    const rule = new RegExp(readEnterRule());
    expect(["  Card", "  Stack row", "input"].filter((line) => rule.test(line))).toHaveLength(3);
    expect(["  Cards", "  input: string"].filter((line) => rule.test(line))).toEqual([]);
  });

  it("does not indent lines that are moved or pasted", () => {
    expect(read("../language-configuration.json")).not.toContain("indentationRules");
    for (const id of ["viewlayout", "viewspec"]) {
      expect(read(`../../zed/languages/${id}/config.toml`)).toContain(
        "auto_indent_on_paste = false\n",
      );
    }
  });

  it.each([
    ["viewlayout", layoutParents],
    ["viewspec", specParents],
  ])("covers the same lines in Neovim for %s", (id, parents) => {
    const names = read(`../../neovim/ftplugin/${id}.lua`)
      .match(/cinwords = '([^']*)'/)?.[1]
      ?.split(",");
    expect(sorted(names ?? [])).toEqual(sorted(parents));
  });

  it.each([
    ["viewlayout", layoutParents],
    ["viewspec", specParents],
  ])("covers the same lines in Zed for %s", (id, parents) => {
    const names = read(`../../zed/languages/${id}/config.toml`)
      .match(/increase_indent_pattern = "[^(]*\(([^)]*)\)/)?.[1]
      ?.split("|");
    expect(sorted(names ?? [])).toEqual(sorted(parents));
  });
});
