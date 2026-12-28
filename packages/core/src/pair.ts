import {
  quote,
  readText,
  replaceWith,
  report,
  reportWarning,
  walkNodes,
  type Diagnostic,
  type ParseResult,
  type Range,
  type SyntaxNode,
  type Token,
} from "./document.js";
import {
  areaElements,
  controlElements,
  disableElements,
  fieldTypes,
  interactiveElements,
  repeatedElements,
  revealElements,
  textElements,
  typedElements,
} from "./language.js";
import { findSubmits } from "./layout.js";
import { closest } from "./similarity.js";
import { readDisabled, readShow, readStrings, readWhen } from "./spec.js";

/** Lists the texts of the named elements in a layout document, in document order. */
export function listTexts(layout: ParseResult, elements: Iterable<string>): string[] {
  const names = new Set(elements);
  const texts = new Set<string>();
  walkNodes(layout.nodes, (node) => {
    const text = node.tokens[0]?.quoted;
    if (text !== undefined && names.has(node.keyword)) {
      texts.add(text);
    }
  });
  return [...texts];
}

/** A text in a layout document, with the element that has it and the areas around that element. */
export interface LayoutPlace {
  element: string;
  text: string;
  /** The texts of the area elements the element is inside, outermost first. */
  areas: readonly string[];
}

/** Lists every place of a text in a layout document, in document order. */
export function listPlaces(layout: ParseResult): LayoutPlace[] {
  const places: LayoutPlace[] = [];
  const visit = (nodes: readonly SyntaxNode[], areas: readonly string[]): void => {
    for (const { keyword: element, tokens, children } of nodes) {
      const text = tokens[0]?.quoted;
      if (text !== undefined) {
        places.push({ element, text, areas });
      }
      visit(children, text !== undefined && areaElements.has(element) ? [...areas, text] : areas);
    }
  };
  visit(layout.nodes, []);
  return places;
}

/** A layout document that belongs to a spec document. */
export interface PairedLayout {
  fileName: string;
  result: ParseResult;
}

/** The name of the screen a document file belongs to: everything before the first dot. */
export function screenFileName(fileName: string): string {
  return fileName.split(".", 1)[0] ?? "";
}

/**
 * Picks the layouts of a spec document among the files of its folder:
 * `<name>.vl` first, then every `<name>.<other>.vl`, sorted. Names match in any
 * Unicode normalization form and are returned as given.
 */
export function findLayouts(specFileName: string, fileNames: Iterable<string>): string[] {
  const name = screenFileName(specFileName).normalize();
  const base = `${name}.vl`;
  return [...fileNames]
    .filter((fileName) => fileName.endsWith(".vl") && screenFileName(fileName).normalize() === name)
    .sort()
    .sort(
      (first, second) => Number(second.normalize() === base) - Number(first.normalize() === base),
    );
}

/**
 * Checks the names a spec document shares with its layout documents.
 *
 * @param layouts - The documents that `findLayouts` picks for `specFileName`.
 */
export function validatePair(
  spec: ParseResult,
  specFileName: string,
  layouts: readonly PairedLayout[],
): Diagnostic[] {
  const result: ParseResult = { kind: "vsp", nodes: [], diagnostics: [] };
  const screenLine = spec.nodes.find((node) => node.keyword === "screen");
  const screen = screenLine?.tokens[0];
  const top = screen ?? screenLine ?? { line: 1, column: 1, length: 0 };
  const name = screenFileName(specFileName);
  if (specFileName !== `${name}.vsp`) {
    report(
      result,
      top,
      "vsp.name.dot",
      `A spec name has no second dot: write the behavior of every layout in ${name}.vsp.`,
    );
    return result.diagnostics;
  }
  if (layouts.length === 0) {
    report(
      result,
      top,
      "vsp.layout.missing",
      `This spec has no layout: add ${name}.vl to the same folder.`,
    );
    return result.diagnostics;
  }

  if (screen !== undefined && spec.screen !== undefined) {
    checkScreens(screen, spec.screen);
  }

  walkNodes(spec.nodes, (node, parent) => {
    const [first] = node.tokens;
    if (node.keyword === "label" && parent?.keyword === "field" && readText(node) !== undefined) {
      check(first, controlElements, "vsp.field.unmatchedLabel", "input control");
    }
    if (node.keyword === "type" && parent?.keyword === "field") {
      checkType(node, parent);
    }
    if (node.keyword === "when" && parent === undefined) {
      const { element, labels, area } = readWhen(node);
      if (checkArea(area)) {
        for (const label of labels) {
          if (element === undefined) {
            check(label, interactiveElements, "vsp.when.unmatchedLabel", "element", area);
          } else if (interactiveElements.has(element.text)) {
            check(label, [element.text], "vsp.when.unmatchedLabel", element.text, area);
          }
        }
      }
    }
    if (node.keyword === "disable" && parent === undefined) {
      const disabled = readDisabled(node);
      if (disabled !== undefined && checkArea(disabled.area)) {
        check(
          disabled.text,
          disableElements,
          "vsp.disable.unmatchedText",
          "element that can be disabled",
          disabled.area,
        );
      }
    }
    if (node.keyword === "show" && parent === undefined) {
      const show = readShow(node);
      const isRepeated = show?.form === "each";
      const kind = isRepeated ? repeatedElements.join(" or ") : "text";
      check(
        show?.text,
        isRepeated ? repeatedElements : textElements,
        "vsp.show.unmatchedText",
        kind,
      );
      if (show?.form === "position") {
        check(show.name, interactiveElements, "vsp.show.unmatchedText", "element");
      }
    }
    if (parent?.keyword === "when" || parent?.keyword === "success") {
      const revealed = revealElements.get(node.keyword);
      if (revealed !== undefined) {
        check(first, revealed, "vsp.target.unmatched", revealed.join(" or "));
      } else if (node.keyword === "do") {
        for (const text of readStrings(node)) {
          check(text, textElements, "vsp.step.unmatchedText", "text");
        }
      }
    }
  });
  warnAboutUnused(result, spec, layouts, top);
  return result.diagnostics;

  function checkScreens(token: Token, specScreen: string): void {
    const screens = new Map<string, string[]>();
    for (const { fileName, result: layout } of layouts) {
      if (layout.screen) {
        screens.set(layout.screen, [...(screens.get(layout.screen) ?? []), fileName]);
      }
    }
    for (const [other, fileNames] of screens) {
      if (other !== specScreen) {
        report(
          result,
          token,
          "vsp.screen.mismatch",
          `The screen name "${specScreen}" does not match "${other}" in ${fileNames.join(", ")}. Use the same screen name in the .vsp and every layout.`,
          screens.size === 1 ? replaceWith(token, quote(other)) : undefined,
        );
      }
    }
  }

  function checkType(node: SyntaxNode, field: SyntaxNode): void {
    const label = field.children.find((child) => child.keyword === "label");
    const text = label && readText(label);
    const [value] = node.tokens;
    if (value === undefined || !text || !fieldTypes.includes(node.args)) {
      return;
    }
    const found = [...controlElements].filter((control) =>
      listAllTexts(layouts, [control]).includes(text),
    );
    if (found.length === 0 || found.some((name) => typedElements.includes(name))) {
      return;
    }
    const fileNames = layouts
      .filter(({ result: layout }) => listTexts(layout, found).includes(text))
      .map(({ fileName }) => fileName);
    report(
      result,
      value,
      "vsp.field.typeElement",
      `Remove this line: "${text}" is a ${found.join(" and a ")} in ${fileNames.join(", ")}, and only a field of an ${typedElements.join(" or ")} takes a type.`,
      { ...value, title: "Remove this line", text: "", removesLine: true },
    );
  }

  /** Whether the texts of a line can be checked: it names no area, or one that a layout has. */
  function checkArea(area: Token | undefined): boolean {
    return (
      area === undefined ||
      check(area, areaElements, "vsp.area.unmatched", [...areaElements].join(" or "))
    );
  }

  /** Reports a text that no named element has, in the area when given; returns whether one has it. */
  function check(
    token: Token | undefined,
    elements: Iterable<string>,
    code: string,
    kind: string,
    area?: Token,
  ): boolean {
    if (token?.quoted === undefined) {
      return true;
    }
    const texts = listAllTexts(layouts, elements, area?.quoted);
    const isFound = texts.includes(token.quoted);
    if (!isFound) {
      const similar = closest(token.quoted, texts);
      report(
        result,
        token,
        code,
        `"${token.quoted}" does not match any ${kind} in ${area === undefined ? "" : `${area.text} of `}${layouts.map(({ fileName }) => fileName).join(", ")}.`,
        similar === undefined ? undefined : replaceWith(token, quote(similar)),
      );
    }
    return isFound;
  }
}

function listAllTexts(
  layouts: readonly PairedLayout[],
  elements: Iterable<string>,
  area?: string,
): string[] {
  const names = new Set(elements);
  const places = layouts.flatMap(({ result }) => listPlaces(result));
  return [
    ...new Set(
      places.flatMap(({ element, text, areas }) =>
        names.has(element) && (area === undefined || areas.includes(area)) ? [text] : [],
      ),
    ),
  ];
}

/** Warns about the buttons and links that no `when` line mentions and that submit no form. */
function warnAboutUnused(
  result: ParseResult,
  spec: ParseResult,
  layouts: readonly PairedLayout[],
  top: Range,
): void {
  const whens = spec.nodes.filter((node) => node.keyword === "when").map(readWhen);
  const forms = spec.nodes.filter((node) => node.keyword === "form");
  const actions = forms.map((node) => node.tokens[1]?.text.slice(1).toLowerCase());
  const fields = forms.flatMap((form) => form.children.flatMap((field) => field.children));
  const labels = fields.flatMap((line) => (line.keyword === "label" ? (readText(line) ?? []) : []));
  const submits = layouts.flatMap(({ result: layout }) => findSubmits(layout, labels));
  const unused = ["Button", "Link"].flatMap((element) =>
    listAllTexts(layouts, [element]).filter(
      (text) =>
        !submits.includes(text) &&
        !actions.includes(text.replaceAll(/[^\p{L}\p{N}]/gu, "").toLowerCase()) &&
        !whens.some(
          (when) =>
            (when.element === undefined || when.element.text === element) &&
            when.labels.some((label) => label.quoted === text),
        ),
    ),
  );
  if (unused.length > 0) {
    const names = [...new Set(unused)].map(quote).join(", ");
    reportWarning(
      result,
      top,
      "vsp.button.unused",
      `Nothing says what these buttons and links do: ${names}.`,
    );
  }
}
