import {
  quote,
  readText,
  replaceWith,
  report,
  reportWarning,
  walkNodes,
  type Diagnostic,
  type ParseResult,
  type SyntaxNode,
  type Token,
} from "./document.js";
import {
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
import { readDisabledValue, readShow, readStrings, readWhen } from "./spec.js";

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

/**
 * Checks the names a spec document shares with its layout document.
 * Pass `undefined` when `uses` does not name an existing layout document.
 */
export function validatePair(spec: ParseResult, layout: ParseResult | undefined): Diagnostic[] {
  const result: ParseResult = { kind: "vsp", nodes: [], diagnostics: [] };
  if (layout === undefined) {
    const token = spec.nodes.find((node) => node.keyword === "uses")?.tokens[0];
    if (token?.quoted !== undefined) {
      report(
        result,
        token,
        "vsp.uses.missing",
        `uses must name an existing .vl file, but found "${token.quoted}".`,
      );
    }
    return result.diagnostics;
  }

  const screen = spec.nodes.find((node) => node.keyword === "screen")?.tokens[0];
  if (screen !== undefined && spec.screen !== undefined && layout.screen) {
    if (spec.screen !== layout.screen) {
      report(
        result,
        screen,
        "vsp.screen.mismatch",
        `The screen name "${spec.screen}" does not match "${layout.screen}" in ${spec.uses ?? "the layout"}.`,
        replaceWith(screen, quote(layout.screen)),
      );
    }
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
      const { element, labels } = readWhen(node);
      for (const label of labels) {
        if (element === undefined) {
          check(label, interactiveElements, "vsp.when.unmatchedLabel", "element");
        } else if (interactiveElements.has(element.text)) {
          check(label, [element.text], "vsp.when.unmatchedLabel", element.text);
        }
      }
    }
    if (node.keyword === "disable" && parent === undefined && readDisabledValue(node)) {
      check(first, disableElements, "vsp.disable.unmatchedText", "element that can be disabled");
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
  warnAboutUnused(result, spec, layout);
  return result.diagnostics;

  function checkType(node: SyntaxNode, field: SyntaxNode): void {
    const label = field.children.find((child) => child.keyword === "label");
    const text = label && readText(label);
    const [value] = node.tokens;
    if (layout === undefined || value === undefined || !text || !fieldTypes.includes(node.args)) {
      return;
    }
    const found = [...controlElements].filter((name) => listTexts(layout, [name]).includes(text));
    if (found.length === 0 || found.some((name) => typedElements.includes(name))) {
      return;
    }
    report(
      result,
      value,
      "vsp.field.typeElement",
      `Remove this line: "${text}" is a ${found.join(" and a ")} in ${spec.uses ?? "the layout"}, and only a field of an ${typedElements.join(" or ")} takes a type.`,
      { ...value, title: "Remove this line", text: "", removesLine: true },
    );
  }

  function check(
    token: Token | undefined,
    elements: Iterable<string>,
    code: string,
    kind: string,
  ): void {
    if (token?.quoted === undefined || layout === undefined) {
      return;
    }
    const texts = listTexts(layout, elements);
    if (!texts.includes(token.quoted)) {
      const similar = closest(token.quoted, texts);
      report(
        result,
        token,
        code,
        `"${token.quoted}" does not match any ${kind} in ${spec.uses ?? "the layout"}.`,
        similar === undefined ? undefined : replaceWith(token, quote(similar)),
      );
    }
  }
}

/** Warns about the buttons and links that no `when` line mentions and that submit no form. */
function warnAboutUnused(result: ParseResult, spec: ParseResult, layout: ParseResult): void {
  const whens = spec.nodes.filter((node) => node.keyword === "when").map(readWhen);
  const forms = spec.nodes.filter((node) => node.keyword === "form");
  const actions = forms.map((node) => node.tokens[1]?.text.slice(1).toLowerCase());
  const fields = forms.flatMap((form) => form.children.flatMap((field) => field.children));
  const submits = findSubmits(
    layout,
    fields.flatMap((line) => (line.keyword === "label" ? (readText(line) ?? []) : [])),
  );
  const unused = ["Button", "Link"].flatMap((element) =>
    listTexts(layout, [element]).filter(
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
  const uses = spec.nodes.find((node) => node.keyword === "uses");
  if (unused.length > 0 && uses !== undefined) {
    const names = [...new Set(unused)].map(quote).join(", ");
    reportWarning(
      result,
      uses,
      "vsp.button.unused",
      `Nothing says what these buttons and links do: ${names}.`,
    );
  }
}
