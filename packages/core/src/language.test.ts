import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  attributes,
  conditions,
  elements,
  events,
  findAttribute,
  findElement,
  keywords,
  parseViewLayout,
  screenEvents,
  type AttributeValue,
  type KeywordArgument,
} from "./index.js";

function readDoc(path: string): string {
  return readFileSync(new URL(`../../../docs/${path}`, import.meta.url), "utf8");
}

function readRows(path: string): string[][] {
  return readDoc(path)
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) =>
      line
        .split(/(?<!\\)\|/)
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

const words = {
  en: {
    any: "any element",
    camelName: "camelCase name",
    count: "whole number",
    document: "top level",
    exceptionCase: "an exception name",
    flag: "no value",
    number: "number",
    optional: "optional",
    pascalName: "PascalCase name",
    required: "required",
    text: "double-quoted text",
    words: "free words",
  },
  ko: {
    any: "모든 요소",
    camelName: "camelCase 이름",
    count: "0 이상의 정수",
    document: "최상위",
    exceptionCase: "예외 이름",
    flag: "값 없음",
    number: "숫자",
    optional: "선택",
    pascalName: "PascalCase 이름",
    required: "필수",
    text: "큰따옴표 텍스트",
    words: "자유로운 문장",
  },
};

type Words = (typeof words)["en"];

function list(values: readonly string[]): string {
  return values.length === 0 ? "-" : values.map((value) => `\`${value}\``).join(", ");
}

function describeValue(value: AttributeValue, { flag, text }: Words): string {
  switch (value.type) {
    case "flag":
      return flag;
    case "choice":
      return list(value.values);
    case "integer":
      return `${value.min}–${value.max}`;
    case "lines":
      return "`3`, `1-6`";
    case "ratio":
      return "`16:9`";
    case "text":
      return text;
  }
}

function describeArgument(argument: KeywordArgument, word: Words): string {
  switch (argument.type) {
    case "none":
      return "-";
    case "choice":
      return list(argument.values);
    case "form":
      return "`FormName @actionName`";
    case "when":
      return '`"Label" is pressed`';
    case "show":
      return '`name in "Text"`';
    case "disable":
      return '`"Text" when name is true`';
    case "update":
      return '`name "note"`';
    default:
      return word[argument.type];
  }
}

describe("language definition", () => {
  it.each([
    ["viewlayout-spec.md", words.en],
    ["ko/viewlayout-spec.md", words.ko],
  ])("%s has the same elements and attributes", (path, word) => {
    const common = findElement("Card")?.children ?? [];
    const elementRows = elements.map(({ name, text, directions, children, attributes: names }) => {
      const hasAny = common.every((child) => children.includes(child));
      const rest = children.filter((child) => !hasAny || !common.includes(child));
      const contents = [...(hasAny ? [word.any] : []), ...(rest.length > 0 ? [list(rest)] : [])];
      return [
        `\`${[name, directions?.join("\\|")].filter(Boolean).join(" ")}\``,
        text === "none" ? "-" : word[text],
        contents.join(", ") || "-",
        list(names),
      ];
    });
    const attributeRows = attributes.map(({ name, value }) => [
      `\`${name}\``,
      describeValue(value, word),
    ]);
    const rows = readRows(path);
    expect(rows.filter((row) => row.length === 5).map((row) => row.toSpliced(1, 1))).toEqual(
      elementRows,
    );
    expect(rows.filter((row) => row.length === 3).map((row) => row.slice(0, 2))).toEqual(
      attributeRows,
    );
  });

  it.each([
    ["viewspec-spec.md", words.en],
    ["ko/viewspec-spec.md", words.ko],
  ])("%s has the same keywords", (path, word) => {
    const expected = keywords.map(({ name, parents, argument }) => [
      `\`${name}\``,
      parents
        .map((parent) =>
          parent === "document" || parent === "exceptionCase" ? word[parent] : `\`${parent}\``,
        )
        .join(", "),
      describeArgument(argument, word),
    ]);
    const rows = readRows(path).filter((row) => row.length === 4);
    expect(rows.map((row) => row.slice(0, 3))).toEqual(expected);
    const eventRows = readRows(path).filter((row) => row.length === 2);
    expect(eventRows.map((row) => row[0])).toEqual(
      [...events, ...screenEvents].map(({ name }) => `\`${name}\``),
    );
  });

  const changes = ["becomes", ...conditions];
  const states = conditions.map((condition) => `is ${condition}`);

  it.each([
    ["viewspec-spec.md", "### Without the user", changes],
    ["ko/viewspec-spec.md", "### 사용자 없이 시작되는 일", changes],
    ["viewspec-spec.md", "## What cannot be used", states],
    ["ko/viewspec-spec.md", "## 쓸 수 없는 때", states],
  ])("%s names every condition under %s", (path, heading, words) => {
    const section = readDoc(path).split(`\n${heading}\n`)[1]?.split("\n## ")[0];
    for (const word of words) {
      expect(section).toContain(`\`${word}\``);
    }
  });

  it("has the same meanings in the English specs", () => {
    const rows = [...readRows("viewlayout-spec.md"), ...readRows("viewspec-spec.md")];
    const meanings = rows.map((row) => row[row.length === 5 ? 1 : row.length - 1]);
    expect(meanings).toEqual(
      [...elements, ...attributes, ...events, ...screenEvents, ...keywords].map(
        (item) => item.summary,
      ),
    );
  });

  it("only refers to elements and attributes that exist", () => {
    for (const element of elements) {
      expect(element.children.filter((name) => findElement(name) === undefined)).toEqual([]);
      expect(element.attributes.filter((name) => findAttribute(name) === undefined)).toEqual([]);
    }
  });

  it.each(
    elements.filter(({ name }) => name !== "View").map(({ name, example }) => [name, example]),
  )("has a valid example for %s", (name, example) => {
    const owner = { Tab: "Tabs", Row: 'Table "T"', Option: 'Select "S"' }[name];
    const lines = owner === undefined ? [] : [owner];
    const indent = owner === undefined ? "  " : "    ";
    const body = [
      ...lines.map((line) => `  ${line}`),
      ...example.split("\n").map((line) => indent + line),
    ].join("\n");
    expect(parseViewLayout(`screen "S"\n\nView\n${body}\n`).diagnostics).toEqual([]);
  });
});
