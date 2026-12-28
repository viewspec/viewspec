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
import { isInteraction, readDisabled, readShow, readStrings, readWhen } from "./spec.js";

/** A text in a layout document, with the element that has it and the areas around that element. */
export interface LayoutPlace {
  node: SyntaxNode;
  element: string;
  text: string;
  /** The texts of the area elements the element is inside, outermost first. */
  areas: readonly string[];
  /** The title of the Overlay the element is inside. */
  overlay?: string;
}

/** Lists every place of a text in a layout document, in document order. */
export function listPlaces(layout: ParseResult): LayoutPlace[] {
  const places: LayoutPlace[] = [];
  const visit = (
    nodes: readonly SyntaxNode[],
    areas: readonly string[],
    overlay?: string,
  ): void => {
    for (const node of nodes) {
      const { keyword: element, tokens, children } = node;
      const text = tokens[0]?.quoted;
      if (text !== undefined) {
        places.push({ node, element, text, areas, ...(overlay === undefined ? {} : { overlay }) });
      }
      visit(
        children,
        text !== undefined && areaElements.has(element) ? [...areas, text] : areas,
        element === "Overlay" ? text : overlay,
      );
    }
  };
  visit(layout.nodes, []);
  return places;
}

/**
 * Lists the texts of the named elements in a layout document, in document order;
 * only those inside the area, when one is given.
 */
export function listTexts(
  layout: ParseResult,
  elements: Iterable<string>,
  area?: string,
): string[] {
  return listPlacedTexts(listPlaces(layout), elements, area);
}

function listPlacedTexts(
  places: readonly LayoutPlace[],
  elements: Iterable<string>,
  area?: string,
): string[] {
  const names = new Set(elements);
  const texts = places.flatMap(({ element, text, areas }) =>
    names.has(element) && (area === undefined || areas.includes(area)) ? [text] : [],
  );
  return [...new Set(texts)];
}

/** What a line with `in` covers: the places inside the area, of the element when it names one. */
export interface Narrowing {
  element?: string;
  area: string;
}

/**
 * Lists the Overlays in which a line without `in` would still mean this text:
 * those that have it on one of the elements, at a place that no narrowing covers.
 */
export function listOpenOverlays(
  places: readonly LayoutPlace[],
  text: string,
  elements: ReadonlySet<string>,
  narrowings: readonly Narrowing[] = [],
): string[] {
  const overlays = places.flatMap((place) =>
    place.overlay !== undefined &&
    place.text === text &&
    elements.has(place.element) &&
    !narrowings.some(
      ({ element, area }) =>
        place.areas.includes(area) && (element === undefined || element === place.element),
    )
      ? [place.overlay]
      : [],
  );
  return [...new Set(overlays)];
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

  const placedLayouts = layouts.map(({ fileName, result: layout }) => ({
    fileName,
    places: listPlaces(layout),
  }));
  const places = placedLayouts.flatMap((layout) => layout.places);

  walkNodes(spec.nodes, (node, parent) => {
    const [first] = node.tokens;
    if (node.keyword === "label" && parent?.keyword === "field" && readText(node) !== undefined) {
      check(first, controlElements, "vsp.field.unmatchedLabel", "input control");
    }
    if (node.keyword === "type" && parent?.keyword === "field") {
      checkType(node, parent);
    }
    if (node.keyword === "when" && parent === undefined) {
      const parts = readWhen(node);
      const { element, labels, area } = parts;
      if (checkArea(area)) {
        for (const label of labels) {
          if (element === undefined) {
            check(label, interactiveElements, "vsp.when.unmatchedLabel", "element", area);
          } else if (interactiveElements.has(element.text)) {
            check(label, [element.text], "vsp.when.unmatchedLabel", element.text, area);
          }
          if (area === undefined && isInteraction(parts)) {
            requireArea(node, label, element?.text);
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
        if (disabled.area === undefined) {
          requireArea(node, disabled.text);
        }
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
  warnAboutUnused(result, spec, layouts, places, top);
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
      listPlacedTexts(places, [control]).includes(text),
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

  /** Reports a text of a line without `in` that stands in two or more Overlays of a layout. */
  function requireArea(line: SyntaxNode, token: Token, element?: string): void {
    const text = token.quoted;
    if (text === undefined) {
      return;
    }
    const ofElement = element === undefined ? undefined : new Set([element]);
    const elements = ofElement ?? (line.keyword === "when" ? interactiveElements : disableElements);
    const narrowings = listNarrowings(spec, line, text);
    for (const layout of placedLayouts) {
      const overlays = listOpenOverlays(layout.places, text, elements, narrowings);
      if (overlays.length > 1) {
        report(
          result,
          token,
          "vsp.area.required",
          `"${text}" is in the Overlays ${overlays.map(quote).join(", ")} of ${layout.fileName}. Add in to say which one, as in ${quote(text)} in ${quote(overlays[0] ?? "")}.`,
        );
        return;
      }
    }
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
    const texts = listPlacedTexts(places, elements, area?.quoted);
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

/**
 * Lists what the lines with `in` cover of a text for a line without it: lines of
 * the same keyword, and for `when` of the same interaction.
 */
function listNarrowings(spec: ParseResult, line: SyntaxNode, text: string): Narrowing[] {
  const event = line.keyword === "when" ? readWhen(line).event?.text : undefined;
  return spec.nodes
    .filter((node) => node.keyword === line.keyword)
    .flatMap((node) => {
      if (node.keyword === "disable") {
        const disabled = readDisabled(node);
        return disabled?.text.quoted === text && disabled.area?.quoted !== undefined
          ? [{ area: disabled.area.quoted }]
          : [];
      }
      const when = readWhen(node);
      return when.area?.quoted !== undefined &&
        when.event?.text === event &&
        when.labels.some((label) => label.quoted === text)
        ? [
            {
              area: when.area.quoted,
              ...(when.element === undefined ? {} : { element: when.element.text }),
            },
          ]
        : [];
    });
}

/**
 * Warns about the places of buttons and links that no `when` line reaches and that
 * submit no form. A text that a line with `in` names is written with an area of the place:
 * the innermost one where a new line would be less narrow than the lines that reach
 * other places of that text there, when there is one.
 */
function warnAboutUnused(
  result: ParseResult,
  spec: ParseResult,
  layouts: readonly PairedLayout[],
  places: readonly LayoutPlace[],
  top: Range,
): void {
  const whens = spec.nodes.filter((node) => node.keyword === "when").map(readWhen);
  const forms = spec.nodes.filter((node) => node.keyword === "form");
  const actions = forms.map((node) => node.tokens[1]?.text.slice(1).toLowerCase());
  const fields = forms.flatMap((form) => form.children.flatMap((field) => field.children));
  const labels = fields.flatMap((line) => (line.keyword === "label" ? (readText(line) ?? []) : []));
  const submits = layouts.flatMap(({ result: layout }) => findSubmits(layout, labels));
  const narrowed = new Set(
    whens.flatMap((when) => (when.area ? when.labels.map((label) => label.quoted) : [])),
  );
  const listDepths = (place: LayoutPlace): number[] =>
    whens
      .filter(
        (when) =>
          (when.element === undefined || when.element.text === place.element) &&
          (when.area === undefined || place.areas.includes(when.area.quoted ?? "")) &&
          when.labels.some((label) => label.quoted === place.text),
      )
      .map((when) => (when.area ? place.areas.lastIndexOf(when.area.quoted ?? "") : -1));
  const reached = places.flatMap((place) => {
    const depths = listDepths(place);
    return depths.length === 0 ? [] : [{ ...place, depth: Math.max(...depths) }];
  });
  const unused = ["Button", "Link"].flatMap((element) =>
    places
      .filter(
        (place) =>
          place.element === element &&
          !submits.includes(place.text) &&
          !actions.includes(place.text.replaceAll(/[^\p{L}\p{N}]/gu, "").toLowerCase()) &&
          listDepths(place).length === 0,
      )
      .map(({ text, areas }) => {
        const free = areas.findLast(
          (name) =>
            !reached.some(
              (place) =>
                place.text === text &&
                place.areas.includes(name) &&
                place.areas.lastIndexOf(name) >= place.depth,
            ),
        );
        const area = free ?? areas.at(-1);
        return area !== undefined && narrowed.has(text)
          ? `${quote(text)} in ${quote(area)}`
          : quote(text);
      }),
  );
  if (unused.length > 0) {
    const names = [...new Set(unused)].join(", ");
    reportWarning(
      result,
      top,
      "vsp.button.unused",
      `Nothing says what these buttons and links do: ${names}.`,
    );
  }
}
