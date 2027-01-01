import { readAttribute, type ParseResult, type SyntaxNode } from "@viewspec/core";
import {
  clipped,
  colors,
  column,
  framed,
  named,
  outline,
  rectangle,
  row,
  shape,
  shrinkToFit,
  tag,
  textBox,
  type Alignment,
  type Box,
} from "./box.js";
import { escapeXml, measureText, type TextSize } from "./text.js";

const spacing: Readonly<Record<string, number>> = { none: 0, sm: 8, md: 16, lg: 24 };
const widths: Readonly<Record<string, number>> = { sm: 220, md: 320, lg: 440 };
/** How tall a Scroll gets before its content is cut off. */
const heights: Readonly<Record<string, number>> = { sm: 160, md: 280, lg: 400 };
const alignments: readonly string[] = ["start", "center", "end", "between", "around"];

const textLimit = 440;
const controlHeight = 36;
const cardPadding = 16;
const margin = 24;
const lineHeight = 22;
/** The share of a Scroll that one full item takes when the next one peeks. */
const peekShare = 0.85;
/** Narrower elements stop shrinking and widen their container instead. */
const minWidth = 40;

/** Elements that fill the width of a column unless it aligns its children. */
const blockElements: ReadonlySet<string> = new Set([
  "Stack",
  "Grid",
  "Layer",
  "Scroll",
  "Form",
  "Card",
  "List",
  "Section",
  "Tabs",
  "Table",
  "Input",
  "TextArea",
  "Select",
  "Radio",
  "Slider",
  "Chart",
]);

interface Context {
  isRtl: boolean;
  /** Buttons are drawn as full-width lines, as in a menu. */
  isMenu: boolean;
  /** Panels that are hidden at first, drawn below the screen. */
  hidden: SyntaxNode[];
  /** The frame widths of the fields drawn so far. */
  fields: number[];
  /** The frame width of the only field of the screen, for `width=anchor`. */
  anchor?: number | undefined;
}

/**
 * Draws a layout document as an SVG wireframe. Overlays and all but the first
 * tab are drawn below the screen, because they are hidden at first.
 *
 * @throws when the document has diagnostics.
 */
export function renderWireframe(layout: ParseResult): string {
  const [diagnostic] = layout.diagnostics;
  const view = layout.nodes.find((node) => node.keyword === "View");
  if (diagnostic !== undefined || view === undefined) {
    throw new Error(
      `Cannot draw a document with errors: ${diagnostic?.code ?? "vl.view.root"} ${diagnostic?.message ?? ""}`,
    );
  }

  const drawn = withoutHiddenText(view);
  const first = buildPanels(drawn, layout.screen ?? "", undefined);
  const [only, ...others] = first.fields;
  const isAnchored = view.children.some((node) => attribute(node, "width") === "anchor");
  const { panels } =
    !isAnchored || only === undefined || others.length > 0
      ? first
      : buildPanels(drawn, layout.screen ?? "", only);

  const content = column(
    panels,
    Math.max(...panels.map((panel) => panel.width)),
    margin,
    "start",
    false,
  );
  const size = { width: content.width + margin * 2, height: content.height + margin * 2 };
  const summary = layout.summary === undefined ? "" : `<desc>${escapeXml(layout.summary)}</desc>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(size.width)}" height="${Math.ceil(size.height)}" viewBox="0 0 ${Math.ceil(size.width)} ${Math.ceil(size.height)}" font-family="system-ui, sans-serif" style="white-space:pre">`,
    `<title>${escapeXml(layout.screen ?? "")}</title>${summary}`,
    tag("rect", { width: "100%", height: "100%", fill: "#f4f4f5" }),
    content.draw(margin, margin),
    "</svg>",
  ].join("");
}

/** Drops every `Text` with `label=hidden`; a cell of a `Row` stays, empty, to keep its column. */
function withoutHiddenText(node: SyntaxNode): SyntaxNode {
  const children = node.children.flatMap((child) => {
    if (child.keyword !== "Text" || !isLabelHidden(child)) {
      return [withoutHiddenText(child)];
    }
    if (node.keyword !== "Row") {
      return [];
    }
    const tokens = child.tokens.flatMap((token) => {
      if (token.quoted !== undefined) {
        return [{ ...token, quoted: "" }];
      }
      return ["label", "size"].includes(readAttribute(token)?.name ?? "") ? [] : [token];
    });
    return [{ ...child, tokens }];
  });
  return { ...node, children };
}

/** Draws the screen and then its hidden panels, noting the width of each field. */
function buildPanels(
  view: SyntaxNode,
  screenName: string,
  anchor: number | undefined,
): { panels: Box[]; fields: readonly number[] } {
  const context: Context = {
    isRtl: attribute(view, "reading") === "rtl",
    isMenu: false,
    hidden: [],
    fields: [],
    anchor,
  };
  const children = view.children.filter((node) => node.keyword !== "Overlay");
  context.hidden.push(...view.children.filter((node) => node.keyword === "Overlay"));

  const width = clamp(preferredStack(children, context), 312, 912);
  const screen = framed(buildColumn(children, width, 16, undefined, context), margin, { rx: 12 });
  const panels = [caption(screenName, screen, context)];
  while (context.hidden.length > 0) {
    const node = context.hidden.shift();
    if (node !== undefined) {
      panels.push(buildPanel(node, context));
    }
  }
  return { panels, fields: context.fields };
}

function buildPanel(node: SyntaxNode, context: Context): Box {
  const isOverlay = node.keyword === "Overlay";
  const placement = attribute(node, "placement") ?? "center";
  const isMenu = isOverlay && placement === "anchor";
  const inner = { ...context, isMenu };
  const title = isOverlay && !isLabelHidden(node) ? textOf(node) : undefined;
  const natural = clamp(
    Math.max(
      preferredStack(node.children, inner),
      title === undefined ? 0 : Math.min(measureText(title, "lg"), textLimit),
    ),
    isMenu ? 160 : 280,
    560,
  );
  const size = isOverlay ? attribute(node, "width") : undefined;
  const anchored =
    context.anchor === undefined || holdsField(node) ? 240 : context.anchor - cardPadding * 2;
  const width =
    size === "anchor" ? anchored : size === "full" ? 560 : (widths[size ?? ""] ?? natural);
  const body = buildColumn(node.children, width, isMenu ? 4 : 12, undefined, inner);
  const heading =
    title === undefined
      ? []
      : [textBox(title, width, { size: isMenu ? "md" : "lg", bold: true, isRtl: context.isRtl })];
  const content = column(
    [...heading, ...(node.children.length === 0 ? [] : [body])],
    width,
    12,
    "start",
    context.isRtl,
  );
  const name = isOverlay ? `Overlay · ${placement}` : `Tab · ${textOf(node)}`;
  return caption(
    isOverlay && title === undefined ? `${name} · ${textOf(node)}` : name,
    framed(content, cardPadding, { rx: 10, "stroke-dasharray": "6 4" }),
    context,
  );
}

function holdsField(node: SyntaxNode): boolean {
  return ["Input", "TextArea", "Select"].includes(node.keyword) || node.children.some(holdsField);
}

function caption(text: string, box: Box, context: Context): Box {
  const label = textBox(text, Math.max(box.width, 240), {
    size: "sm",
    color: colors.muted,
    isRtl: context.isRtl,
  });
  return column([label, box], Math.max(label.width, box.width), 6, "start", context.isRtl);
}

function textOf(node: SyntaxNode): string {
  return node.tokens[0]?.quoted ?? "";
}

function attribute(node: SyntaxNode, name: string): string | undefined {
  for (const token of node.tokens) {
    const item = token.quoted === undefined ? readAttribute(token) : undefined;
    if (item?.name === name) {
      return item.quoted ?? item.value ?? "";
    }
  }
  return undefined;
}

function numberOf(node: SyntaxNode, name: string): number | undefined {
  const value = attribute(node, name);
  return value === undefined ? undefined : Number(value);
}

function isLabelHidden(node: SyntaxNode): boolean {
  return attribute(node, "label") === "hidden";
}

function alignmentOf(node: SyntaxNode): Alignment | undefined {
  return node.tokens.find((token) => alignments.includes(token.text))?.text as
    | Alignment
    | undefined;
}

function space(node: SyntaxNode, name: string, fallback: number): number {
  return spacing[attribute(node, name) ?? ""] ?? fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The sides that an element is pinned to, such as `bottom` and `right`. */
function sidesOf(node: SyntaxNode): readonly string[] {
  return attribute(node, "pin")?.split("-") ?? [];
}

function isRow(node: SyntaxNode): boolean {
  return node.keyword === "Stack" && node.tokens[0]?.text === "row";
}

function preferredStack(nodes: readonly SyntaxNode[], context: Context): number {
  return Math.max(0, ...nodes.map((node) => preferredWidth(node, context)));
}

/** The width a node would take when there is plenty of room. */
function preferredWidth(node: SyntaxNode, context: Context): number {
  const fixed = widths[attribute(node, "width") ?? ""];
  if (fixed !== undefined) {
    return fixed;
  }
  const childWidths = node.children.map((child) => preferredWidth(child, context));
  const widest = Math.max(0, ...childWidths);
  const total = childWidths.reduce((sum, width) => sum + width, 0);
  const label = isLabelHidden(node) ? 0 : Math.min(measureText(textOf(node), "md"), textLimit);

  switch (node.keyword) {
    case "Stack": {
      const padding = space(node, "padding", 0) * 2;
      const gaps = space(node, "gap", 8) * Math.max(0, childWidths.length - 1);
      return padding + (isRow(node) ? total + gaps : widest);
    }
    case "Grid": {
      const count = numberOf(node, "columns") ?? 1;
      return space(node, "padding", 0) * 2 + widest * count + space(node, "gap", 8) * (count - 1);
    }
    case "List": {
      const isText = node.children.map((child) => child.keyword === "Text");
      return Math.max(label, ...childWidths.map((item, index) => item + (isText[index] ? 16 : 0)));
    }
    case "Card":
      return widest + cardPadding * 2;
    case "Section":
      return Math.max(widest, label + 24) + 24;
    case "Tabs":
      return Math.max(
        widest,
        node.children.reduce((sum, tab) => sum + measureText(textOf(tab), "md") + 24, 0),
      );
    case "Table":
      return Math.max(
        label,
        tableColumns(node, context).reduce((sum, width) => sum + width, 0),
      );
    case "Scroll":
      return widest + 16;
    case "Text":
      return Math.min(measureText(textOf(node), sizeOf(node)), textLimit);
    case "Badge":
      return Math.min(measureText(textOf(node), "sm"), textLimit) + 16;
    case "Icon":
      return 20;
    case "Image":
      return attribute(node, "shape") === "circle" ? 40 : 200;
    case "Skeleton":
      return attribute(node, "shape") === "circle" ? 40 : 200;
    case "Button":
    case "Link":
    case "Option":
      return pressableWidth(node, label, context);
    case "Layer": {
      const others = node.children.filter((child) => sidesOf(child).length === 0);
      return Math.max(preferredStack(others, context), pinnedWidth(node, context) + 8);
    }
    case "Input":
      return Math.max(
        label,
        Math.max((numberOf(node, "slots") ?? 0) * 44, node.children.length === 0 ? 240 : 160) +
          pinnedWidth(node, context),
        240,
      );
    case "TextArea":
      return Math.max(label, 240, pinnedWidth(node, context) + 8);
    case "Slider":
      return Math.max(label, 240);
    case "Select":
      return Math.max(label, widest + 26, 240);
    case "Radio":
      return Math.max(label, widest + 26);
    case "Checkbox":
      return label + 26;
    case "Switch":
      return label + 46;
    case "Progress":
      return attribute(node, "value") === undefined ? label + 28 : Math.max(label, 240);
    case "Calendar":
      return 7 * 32;
    case "Chart":
      return 320;
    case "Divider":
      return label + 32;
    default:
      return widest;
  }
}

function sizeOf(node: SyntaxNode): TextSize {
  return (attribute(node, "size") as TextSize | undefined) ?? "md";
}

function pressableWidth(node: SyntaxNode, label: number, context: Context): number {
  const inline = node.children.filter((child) => child.keyword !== "Text");
  const details = node.children.filter((child) => child.keyword === "Text");
  const inlineWidth = inline.reduce((sum, child) => sum + preferredWidth(child, context) + 8, 0);
  const padding = node.keyword === "Button" ? (isLabelHidden(node) ? 16 : 24) : 0;
  return Math.max(label + inlineWidth, preferredStack(details, context) + inlineWidth) + padding;
}

function buildColumn(
  nodes: readonly SyntaxNode[],
  width: number,
  gap: number,
  alignment: Alignment | undefined,
  context: Context,
  /** Whether a pinned element moves to its side; the cells of a table stay in their column. */
  movesPins = true,
): Box {
  const isStretched = alignment === undefined || alignment === "between" || alignment === "around";
  const isLast = (node: SyntaxNode): boolean => sidesOf(node).includes("bottom");
  const ordered = [...nodes.filter((node) => !isLast(node)), ...nodes.filter(isLast)];
  const boxes = ordered.map((node) => {
    const fills =
      attribute(node, "width") === "full" ||
      node.keyword === "Divider" ||
      (isStretched &&
        attribute(node, "width") === undefined &&
        (blockElements.has(node.keyword) || (context.isMenu && node.keyword === "Button")));
    const box = build(
      node,
      fills ? width : Math.min(width, preferredWidth(node, context)),
      context,
    );
    const sides = sidesOf(node);
    if (sides.length === 0 || fills || !movesPins) {
      return box;
    }
    const isCentered = sides.length === 1 && isLast(node);
    return sides.includes("right") || sides.includes("left") || isCentered
      ? row(
          [box],
          width,
          0,
          isCentered ? "center" : sides.includes("right") ? "end" : "start",
          false,
        )
      : box;
  });
  return column(boxes, width, gap, alignment ?? "start", context.isRtl);
}

function buildRow(node: SyntaxNode, width: number, gap: number, context: Context): Box {
  const available = width - gap * Math.max(0, node.children.length - 1);
  const isFull = node.children.map((child) => attribute(child, "width") === "full");
  const preferred = node.children.map((child, index) =>
    isFull[index] === true
      ? Math.min(160, preferredWidth(child, context))
      : child.keyword === "Divider"
        ? verticalDivider(child, 24, context).width
        : preferredWidth(child, context),
  );
  const fitted = shrinkToFit(preferred, available);
  const free = Math.max(0, available - fitted.reduce((sum, item) => sum + item, 0));
  const fullCount = isFull.filter(Boolean).length;
  const boxes = node.children.map((child, index) => {
    const childWidth = (fitted[index] ?? 0) + (isFull[index] === true ? free / fullCount : 0);
    if (child.keyword === "Divider") {
      return undefined;
    }
    const box = build(child, childWidth, context);
    return isFull[index] === true ? column([box], childWidth, 0, "start", context.isRtl) : box;
  });
  const height = Math.max(24, ...boxes.map((box) => box?.height ?? 0));
  return row(
    boxes.map(
      (box, index) => box ?? verticalDivider(node.children[index] ?? node, height, context),
    ),
    width,
    gap,
    alignmentOf(node) ?? "start",
    context.isRtl,
  );
}

/** Draws the Divider of a row: a line from top to bottom, broken by its text. */
function verticalDivider(node: SyntaxNode, height: number, context: Context): Box {
  const line = (length: number): Box =>
    shape(1, length, (x, y) =>
      tag("line", { x1: x, y1: y, x2: x, y2: y + length, stroke: colors.line }),
    );
  const text = textOf(node);
  if (text === "") {
    return line(height);
  }
  if (isLabelHidden(node)) {
    return named(line(height), text);
  }
  const label = textBox(text, 120, { size: "sm", color: colors.muted, isRtl: context.isRtl });
  const side = Math.max(4, (height - label.height - 8) / 2);
  return column([line(side), label, line(side)], label.width, 4, "center", context.isRtl);
}

function build(node: SyntaxNode, width: number, context: Context): Box {
  return marked(buildUnmarked(node, width, context), sidesOf(node));
}

function buildUnmarked(node: SyntaxNode, width: number, context: Context): Box {
  const inner = node.keyword === "Button" ? context : { ...context, isMenu: false };
  const box = buildElement(node, Math.max(width, minWidth), inner);
  return isLabelHidden(node) ? named(box, textOf(node)) : box;
}

/** Draws a thick line on the sides where a box stays while other content moves. */
function marked(box: Box, sides: readonly string[]): Box {
  if (sides.length === 0) {
    return box;
  }
  return shape(box.width, box.height, (x, y) => {
    const right = x + box.width;
    const bottom = y + box.height;
    const ends: Readonly<Record<string, readonly number[]>> = {
      top: [x, y, right, y],
      right: [right, y, right, bottom],
      bottom: [x, bottom, right, bottom],
      left: [x, y, x, bottom],
    };
    const lines = sides.map((side) => {
      const [x1 = x, y1 = y, x2 = x, y2 = y] = ends[side] ?? [];
      return tag("line", { x1, y1, x2, y2, stroke: colors.ink, "stroke-width": 2 });
    });
    return box.draw(x, y) + lines.join("");
  });
}

const pinEdges = ["top", "middle", "bottom"] as const;
const pinPlaces = ["left", "center", "right"] as const;

/** The pinned children of one edge, or of the middle, from left to right. */
interface PinRow {
  edge: (typeof pinEdges)[number];
  boxes: ReadonlyArray<{ place: (typeof pinPlaces)[number]; box: Box }>;
  height: number;
}

function groupPins(
  node: SyntaxNode,
): Array<{ edge: PinRow["edge"]; groups: Array<{ place: string; nodes: SyntaxNode[] }> }> {
  return pinEdges.flatMap((edge) => {
    const groups = pinPlaces.flatMap((place) => {
      const nodes = node.children.filter((child) => {
        const sides = sidesOf(child);
        return (
          sides.length > 0 &&
          (pinEdges.find((item) => sides.includes(item)) ?? "middle") === edge &&
          (pinPlaces.find((item) => sides.includes(item)) ?? "center") === place
        );
      });
      return nodes.length === 0 ? [] : [{ place, nodes }];
    });
    return groups.length === 0 ? [] : [{ edge, groups }];
  });
}

/** The width that the pinned children need to stand beside each other. */
function pinnedWidth(node: SyntaxNode, context: Context): number {
  return Math.max(
    0,
    ...groupPins(node).map(({ groups }) =>
      groups
        .flatMap(({ nodes }) => nodes)
        .reduce((sum, child) => sum + preferredWidth(child, context) + 8, 0),
    ),
  );
}

/** Builds the pinned children; `textWidth` stays free between those of the middle. */
function buildPins(node: SyntaxNode, width: number, textWidth: number, context: Context): PinRow[] {
  return groupPins(node).map(({ edge, groups }) => {
    const nodes = groups.flatMap((group) => group.nodes);
    const free = width - 8 * (nodes.length - 1) - (edge === "middle" ? textWidth : 0);
    const fitted = shrinkToFit(
      nodes.map((child) =>
        attribute(child, "width") === "full" ? free : preferredWidth(child, context),
      ),
      free,
    );
    const boxes = pinPlaces.flatMap((place) => {
      const group = groups.find((item) => item.place === place);
      return group === undefined
        ? []
        : {
            place,
            box: row(
              group.nodes.map((child) =>
                buildUnmarked(child, fitted[nodes.indexOf(child)] ?? 0, context),
              ),
              0,
              8,
              "start",
              context.isRtl,
            ),
          };
    });
    return { edge, boxes, height: Math.max(...boxes.map(({ box }) => box.height)) };
  });
}

/** The smallest area in which the pinned boxes stand apart. */
function sizeOfPins(rows: readonly PinRow[], inset: number): { width: number; height: number } {
  const widthOf = ({ boxes }: PinRow): number =>
    boxes.reduce((sum, { box }) => sum + box.width + 8, inset * 2 - 8);
  return {
    width: Math.max(0, ...rows.map(widthOf)),
    height: rows.reduce((sum, { height }) => sum + height + inset, inset),
  };
}

/** Draws pinned boxes on top of another one, without letting them cover each other. */
function drawPins(base: Box, rows: readonly PinRow[], inset: number): Box {
  const heightOf = (edge: PinRow["edge"]): number =>
    rows.find((item) => item.edge === edge)?.height ?? 0;
  const middle = (base.height + heightOf("top") - heightOf("bottom")) / 2;
  return shape(base.width, base.height, (x, y) => {
    const drawn = rows.flatMap(({ edge, boxes }) => {
      const widthOf = (place: string): number =>
        boxes.find((item) => item.place === place)?.box.width ?? 0;
      const start = widthOf("left") === 0 ? inset : inset + widthOf("left") + 8;
      const end = base.width - (widthOf("right") === 0 ? inset : inset + widthOf("right") + 8);
      return boxes.map(({ place, box }) => {
        const left = {
          left: inset,
          center: Math.max(start, Math.min(end - box.width, (base.width - box.width) / 2)),
          right: base.width - inset - box.width,
        }[place];
        const top = {
          top: inset,
          middle: middle - box.height / 2,
          bottom: base.height - inset - box.height,
        }[edge];
        return box.draw(x + left, y + top);
      });
    });
    return base.draw(x, y) + drawn.join("");
  });
}

/** Adds the pinned children around the text of a field, which gets the space that is left. */
function buildPinned(
  node: SyntaxNode,
  width: number,
  context: Context,
  content: (inner: number) => Box,
  frame?: (width: number, height: number) => Box,
): Box {
  const inset = 4;
  const rows = buildPins(node, width - inset * 2, 80, context);
  const heightOf = (edge: PinRow["edge"]): number =>
    rows.find((item) => item.edge === edge)?.height ?? 0;
  const widthOf = (place: string): number => {
    const found = rows
      .find(({ edge }) => edge === "middle")
      ?.boxes.find((item) => item.place === place);
    return found === undefined ? 0 : found.box.width + inset;
  };
  const [before, after] = [widthOf("left"), widthOf("right")];
  const text = content(Math.max(minWidth, width - before - after));
  const beside = heightOf("middle") === 0 ? 0 : heightOf("middle") + inset * 2;
  const between = Math.max(text.height, beside);
  const above = heightOf("top") === 0 ? 0 : heightOf("top") + inset;
  const below = heightOf("bottom") === 0 ? 0 : heightOf("bottom") + inset;
  const total = above + between + below;
  const outer = Math.max(width, before + text.width + after, sizeOfPins(rows, inset).width);
  const left = context.isRtl ? outer - after - text.width : before;
  const base = shape(
    outer,
    total,
    (x, y) => (frame?.(outer, total).draw(x, y) ?? "") + text.draw(x + left, y + above),
  );
  return drawPins(base, rows, inset);
}

function buildElement(node: SyntaxNode, width: number, context: Context): Box {
  const { isRtl } = context;
  switch (node.keyword) {
    case "Stack":
      return padded(node, width, (inner) =>
        isRow(node)
          ? buildRow(node, inner, space(node, "gap", 8), context)
          : buildColumn(node.children, inner, space(node, "gap", 8), alignmentOf(node), context),
      );
    case "Grid":
      return padded(node, width, (inner) => buildGrid(node, inner, context));
    case "Layer":
      return buildLayer(node, width, context);
    case "Scroll":
      return buildScroll(node, width, context);
    case "Form":
      return buildColumn(node.children, width, 12, undefined, context);
    case "Card":
      return framed(
        buildColumn(node.children, width - cardPadding * 2, 8, undefined, context),
        cardPadding,
        { rx: 10 },
      );
    case "List":
      return buildList(node, width, context);
    case "Section":
      return buildSection(node, width, context);
    case "Tabs":
      return buildTabs(node, width, context);
    case "Table":
      return buildTable(node, width, context);
    case "Text":
      return textBox(textOf(node), width, {
        size: sizeOf(node),
        color: sizeOf(node) === "sm" ? colors.muted : colors.ink,
        bold: ["lg", "xl"].includes(sizeOf(node)),
        isRtl,
        maxLines: numberOf(node, "lines") ?? Infinity,
      });
    case "Icon":
      return buildIcon(textOf(node));
    case "Image":
      return buildImage(node, width, context);
    case "Badge":
      return badge(textOf(node), width, context);
    case "Divider":
      return buildDivider(node, width, context);
    case "Skeleton":
      return attribute(node, "shape") === "circle"
        ? circle(40, { fill: colors.soft, stroke: colors.soft })
        : rectangle(width, 14, { fill: colors.soft, stroke: colors.soft });
    case "Button":
    case "Link":
      return buildPressable(node, width, context);
    case "Input":
      return labeled(node, width, context, buildInput(node, width, context));
    case "TextArea":
      return labeled(node, width, context, buildTextArea(node, width, context));
    case "Select":
      return labeled(node, width, context, buildSelect(node, width, context));
    case "Radio":
      return labeled(
        node,
        width,
        context,
        column(
          node.children.map((option) => buildOption(option, width, context)),
          width,
          6,
          "start",
          isRtl,
        ),
      );
    case "Checkbox":
      return withLabel(rectangle(18, 18, { rx: 4 }), node, width, context);
    case "Switch":
      return withLabel(switchMark(), node, width, context);
    case "Slider":
      return labeled(node, width, context, buildSlider(node, width, context));
    case "Progress":
      return buildProgress(node, width, context);
    case "Calendar":
      return labeled(node, width, context, buildCalendar(context));
    case "Chart":
      return labeled(node, width, context, buildChart(node, width));
    default:
      return shape(0, 0, () => "");
  }
}

function padded(node: SyntaxNode, width: number, content: (inner: number) => Box): Box {
  const padding = space(node, "padding", 0);
  const box = content(Math.max(0, width - padding * 2));
  return shape(box.width + padding * 2, box.height + padding * 2, (x, y) =>
    box.draw(x + padding, y + padding),
  );
}

function buildGrid(node: SyntaxNode, width: number, context: Context): Box {
  const count = numberOf(node, "columns") ?? 1;
  const gap = space(node, "gap", 8);
  const available = Math.max(minWidth, (width - gap * (count - 1)) / count);
  const contents = node.children.map((child) =>
    buildColumn([child], available, 0, undefined, context),
  );
  const cell = Math.max(available, ...contents.map((box) => box.width));
  const rows: Box[] = [];
  for (let index = 0; index < contents.length; index += count) {
    const cells = contents.slice(index, index + count);
    const height = Math.max(...cells.map((box) => box.height));
    rows.push(
      row(
        cells.map((box) => ({ ...column([box], cell, 0, "start", context.isRtl), height })),
        width,
        gap,
        "start",
        context.isRtl,
      ),
    );
  }
  return column(rows, width, gap, "start", context.isRtl);
}

function buildLayer(node: SyntaxNode, width: number, context: Context): Box {
  const boxes = node.children
    .filter((child) => sidesOf(child).length === 0)
    .map((child) => buildColumn([child], width, 0, undefined, context));
  const inset = 8;
  const pins = buildPins(node, width - inset * 2, 0, context);
  const base = shape(
    Math.max(width, sizeOfPins(pins, inset).width, ...boxes.map((box) => box.width)),
    Math.max(0, ...boxes.map((box) => box.height), sizeOfPins(pins, inset).height),
    (x, y) => boxes.map((box) => box.draw(x, y)).join(""),
  );
  return drawPins(base, pins, inset);
}

function buildScroll(node: SyntaxNode, available: number, context: Context): Box {
  const isVertical = node.tokens[0]?.text === "vertical";
  const inner = available - 16;
  const isBelow = (child: SyntaxNode): boolean => isVertical && sidesOf(child).includes("bottom");
  const pinned = node.children.filter(isBelow);
  const rest = node.children.filter((child) => !isBelow(child));
  const start = rest.findIndex((child) => !isVertical || !sidesOf(child).includes("top"));
  const above = start === -1 ? rest : rest.slice(0, start);
  const items = rest.slice(above.length);
  const follows = attribute(node, "follow") !== undefined;
  const all = buildPeek(node, inner, context) ?? buildColumn(items, inner, 8, undefined, context);
  const limit = heights[attribute(node, "height") ?? ""] ?? Infinity;
  const shown =
    isVertical && all.height > limit
      ? clipped(all, all.width, limit, { top: follows ? all.height - limit : 0 })
      : all;
  const content =
    pinned.length + above.length === 0
      ? shown
      : column(
          [above, items, pinned].flatMap((nodes) =>
            nodes.length === 0
              ? []
              : nodes === items
                ? shown
                : buildColumn(nodes, inner, 8, undefined, context),
          ),
          shown.width,
          8,
          "start",
          context.isRtl,
        );
  const width = content.width + 16;
  const height = content.height + (isVertical ? 0 : 12);
  return shape(width, height, (x, y) => {
    const bar = { fill: colors.line, rx: 2 };
    const left = context.isRtl ? x : x + width - 4;
    const length = Math.max(16, (isVertical ? height : width) / 3);
    return (
      content.draw(context.isRtl ? x + 16 : x, y) +
      (isVertical
        ? tag("rect", {
            ...bar,
            x: left,
            y: follows ? y + height - length : y,
            width: 4,
            height: length,
          })
        : tag("rect", { ...bar, x, y: y + height - 4, width: length, height: 4 }))
    );
  });
}

/** Lets the next item of a horizontal Scroll reach into the visible part. */
function buildPeek(node: SyntaxNode, width: number, context: Context): Box | undefined {
  const [line, ...others] = node.children.filter((child) => sidesOf(child).length === 0);
  if (
    attribute(node, "peek") === undefined ||
    node.tokens[0]?.text !== "horizontal" ||
    line === undefined ||
    others.length > 0 ||
    !isRow(line)
  ) {
    return undefined;
  }
  const boxes = line.children.map((item) => {
    const isFull = attribute(item, "width") === "full";
    const itemWidth = isFull ? width * peekShare : preferredWidth(item, context);
    const box = build(item, Math.min(width, itemWidth), context);
    return isFull ? column([box], itemWidth, 0, "start", context.isRtl) : box;
  });
  const items = row(boxes, width, space(line, "gap", 8), "start", context.isRtl);
  const shown = clipped(items, width, items.height, {
    left: context.isRtl ? items.width - width : 0,
  });
  const inset = 8;
  const pins = buildPins(node, width - inset * 2, 0, context);
  const room = pins.length === 0 ? shown : sizeOfPins(pins, inset);
  const base = shape(
    Math.max(shown.width, room.width),
    Math.max(shown.height, room.height),
    shown.draw,
  );
  return drawPins(base, pins, inset);
}

function buildList(node: SyntaxNode, width: number, context: Context): Box {
  const items = node.children.map((child) => {
    if (child.keyword !== "Text") {
      return buildColumn([child], width, 0, undefined, { ...context, isMenu: true });
    }
    const bullet = shape(10, 14, (x, y) =>
      tag("circle", { cx: x + 4, cy: y + 7, r: 2, fill: colors.muted }),
    );
    return row([bullet, build(child, width - 16, context)], width, 6, "start", context.isRtl);
  });
  const list = column(items, width, 6, "start", context.isRtl);
  return textOf(node) === "" ? list : labeled(node, width, context, list);
}

function buildSection(node: SyntaxNode, width: number, context: Context): Box {
  const inner = width - 24;
  const chevron = shape(12, 12, (x, y) =>
    tag("path", {
      d: `M${x + 2} ${y + 4}l4 4l4 -4`,
      fill: "none",
      stroke: colors.ink,
      "stroke-width": 1.5,
    }),
  );
  const title = isLabelHidden(node)
    ? []
    : [
        row(
          [chevron, textBox(textOf(node), inner - 20, { bold: true, isRtl: context.isRtl })],
          inner,
          8,
          "start",
          context.isRtl,
        ),
      ];
  const body =
    node.children.length === 0 ? [] : [buildColumn(node.children, inner, 8, undefined, context)];
  return framed(column([...title, ...body], inner, 8, "start", context.isRtl), 12, {
    "stroke-dasharray": "2 3",
    fill: "none",
  });
}

function buildTabs(node: SyntaxNode, width: number, context: Context): Box {
  const [first, ...rest] = node.children;
  context.hidden.push(...rest);
  const natural = node.children.map((tab) => measureText(textOf(tab), "md") + 24);
  const labels = shrinkToFit(natural, width).map((tabWidth, index) => {
    const label = textBox(textOf(node.children[index] ?? node), Math.max(8, tabWidth - 24), {
      bold: index === 0,
      isRtl: context.isRtl,
    });
    return shape(tabWidth, label.height + 12, (x, y) =>
      [
        label.draw(x + 12, y + 4),
        tag("line", {
          x1: x,
          y1: y + label.height + 11,
          x2: x + tabWidth,
          y2: y + label.height + 11,
          stroke: index === 0 ? colors.ink : colors.soft,
          "stroke-width": 2,
        }),
      ].join(""),
    );
  });
  const panel =
    first === undefined ? [] : [buildColumn(first.children, width, 8, undefined, context)];
  return column(
    [row(labels, width, 0, "start", context.isRtl), ...panel],
    width,
    12,
    "start",
    context.isRtl,
  );
}

function tableColumns(node: SyntaxNode, context: Context): number[] {
  const count = Math.max(0, ...node.children.map((line) => line.children.length));
  return Array.from(
    { length: count },
    (_, index) =>
      24 +
      Math.max(
        ...node.children.map((line) => {
          const cell = line.children[index];
          return cell === undefined ? 0 : Math.min(240, preferredWidth(cell, context));
        }),
      ),
  );
}

function buildTable(node: SyntaxNode, width: number, context: Context): Box {
  const natural = tableColumns(node, context);
  const total = natural.reduce((sum, item) => sum + item, 0);
  const fitted =
    total > width
      ? shrinkToFit(natural, width)
      : natural.map((item) => item + (width - total) / natural.length);
  const contents = node.children.map((line) =>
    line.children.map((cell, index) =>
      buildColumn([cell], (fitted[index] ?? 0) - 24, 0, undefined, context, false),
    ),
  );
  const columns = fitted.map((item, index) =>
    Math.max(item, ...contents.map((line) => (line[index]?.width ?? 0) + 24)),
  );
  const tableWidth = columns.reduce((sum, item) => sum + item, 0);
  const rows = node.children.map((line, lineIndex) => {
    const cells = (contents[lineIndex] ?? []).map((content, index) =>
      shape(columns[index] ?? 0, content.height + 16, (x, y) => content.draw(x + 12, y + 8)),
    );
    const content = row(cells, tableWidth, 0, "start", context.isRtl);
    const isHeader = attribute(line, "header") !== undefined;
    const drawn = shape(tableWidth, content.height, (x, y) =>
      [
        isHeader
          ? tag("rect", { x, y, width: tableWidth, height: content.height, fill: colors.soft })
          : tag("line", { x1: x, y1: y, x2: x + tableWidth, y2: y, stroke: colors.soft }),
        content.draw(x, y),
      ].join(""),
    );
    return marked(drawn, sidesOf(line));
  });
  return labeled(
    node,
    width,
    context,
    framed(column(rows, tableWidth, 0, "start", context.isRtl), 0, { rx: 0 }),
  );
}

function buildIcon(name: string): Box {
  return named(
    shape(20, 20, (x, y) =>
      [
        tag("rect", { ...outline, x: x + 1, y: y + 1, width: 18, height: 18, rx: 5 }),
        `<text x="${x + 10}" y="${y + 14}" font-size="11" text-anchor="middle" fill="${colors.muted}">${escapeXml([...name][0]?.toUpperCase() ?? "")}</text>`,
      ].join(""),
    ),
    name,
  );
}

function circle(size: number, attributes: Readonly<Record<string, string>> = {}): Box {
  const radius = size / 2;
  return shape(size, size, (x, y) =>
    tag("circle", { ...outline, ...attributes, cx: x + radius, cy: y + radius, r: radius - 1 }),
  );
}

function buildImage(node: SyntaxNode, width: number, context: Context): Box {
  const name = textOf(node);
  if (attribute(node, "shape") === "circle") {
    const size = Math.max(24, Math.min(width, attribute(node, "width") === undefined ? 40 : width));
    const initials = name
      .replaceAll(/[^\p{L}\p{N}]/gu, "")
      .slice(0, 2)
      .toUpperCase();
    return named(centered(circle(size, { fill: colors.soft }), initials, context), name);
  }
  const [across = 3, down = 2] = (attribute(node, "ratio") ?? "3:2").split(":").map(Number);
  const height = clamp((width * down) / across, 24, 1200);
  const frame = shape(width, height, (x, y) =>
    [
      rectangle(width, height, { fill: colors.soft }).draw(x, y),
      tag("path", {
        d: `M${x} ${y}l${width} ${height}M${x + width} ${y}l${-width} ${height}`,
        stroke: colors.paper,
      }),
    ].join(""),
  );
  return named(centered(frame, name, context), name);
}

function centered(box: Box, text: string, context: Context): Box {
  const label = textBox(text, Math.max(8, box.width - 8), {
    size: "sm",
    color: colors.muted,
    align: "center",
    isRtl: context.isRtl,
  });
  if (label.height > box.height) {
    return box;
  }
  return shape(
    box.width,
    box.height,
    (x, y) =>
      box.draw(x, y) +
      label.draw(x + (box.width - label.width) / 2, y + (box.height - label.height) / 2),
  );
}

function badge(text: string, width: number, context: Context): Box {
  const label = textBox(text, Math.max(8, width - 16), { size: "sm", isRtl: context.isRtl });
  const height = label.height + 4;
  const frame = rectangle(label.width + 16, height, { rx: Math.min(height / 2, 12) });
  return shape(frame.width, height, (x, y) => frame.draw(x, y) + label.draw(x + 8, y + 2));
}

function buildDivider(node: SyntaxNode, width: number, context: Context): Box {
  const line = (length: number): Box =>
    shape(length, 1, (x, y) =>
      tag("line", { x1: x, y1: y, x2: x + length, y2: y, stroke: colors.line }),
    );
  const text = textOf(node);
  if (text === "" || isLabelHidden(node)) {
    return line(width);
  }
  const label = textBox(text, Math.max(8, width - 48), {
    size: "sm",
    color: colors.muted,
    isRtl: context.isRtl,
  });
  const side = Math.max(8, (width - label.width - 16) / 2);
  return row([line(side), label, line(side)], width, 8, "start", context.isRtl);
}

function buildPressable(node: SyntaxNode, available: number, context: Context): Box {
  const isButton = node.keyword === "Button";
  const isMenuItem = isButton && context.isMenu;
  const padding = isButton ? (isLabelHidden(node) ? 8 : 12) : 0;
  const content = buildInline(node, available - padding * 2, context, {
    isUnderlined: !isButton,
    alignment: isButton && !isMenuItem ? "center" : "start",
  });
  if (!isButton) {
    return content;
  }
  const width = content.width + padding * 2;
  const height = Math.max(isMenuItem ? 28 : controlHeight, content.height + 12);
  const frame = rectangle(width, height, {
    fill: isMenuItem ? colors.paper : colors.soft,
    stroke: isMenuItem ? colors.soft : colors.line,
  });
  return shape(
    width,
    height,
    (x, y) => frame.draw(x, y) + content.draw(x + padding, y + (height - content.height) / 2),
  );
}

/** Draws the first icon before the label, other icons and badges after it, and texts below it. */
function buildInline(
  node: SyntaxNode,
  width: number,
  context: Context,
  style: { isUnderlined: boolean; alignment: Alignment },
): Box {
  const [leading, ...trailing] = node.children.filter((child) =>
    ["Icon", "Image"].includes(child.keyword),
  );
  const badges = node.children.filter((child) => child.keyword === "Badge");
  const details = node.children.filter((child) => child.keyword === "Text");
  const before = leading === undefined ? [] : [leading];
  const after = [...trailing, ...badges];
  const beside = [...before, ...after];
  const besideWidth = beside.reduce((sum, child) => sum + preferredWidth(child, context) + 8, 0);
  const textWidth = Math.max(8, width - besideWidth);
  const texts = [
    ...(isLabelHidden(node)
      ? []
      : [
          textBox(textOf(node), textWidth, {
            underline: style.isUnderlined,
            align: style.alignment === "center" && details.length === 0 ? "center" : "start",
            isRtl: context.isRtl,
          }),
        ]),
    ...details.map((child) =>
      textBox(textOf(child), textWidth, {
        size: "sm",
        color: colors.muted,
        isRtl: context.isRtl,
        maxLines: numberOf(child, "lines") ?? Infinity,
      }),
    ),
  ];
  const text =
    texts.length === 0
      ? []
      : [column(texts, Math.max(...texts.map((box) => box.width)), 2, "start", context.isRtl)];
  const place = (child: SyntaxNode): Box =>
    build(child, Math.min(width, preferredWidth(child, context)), context);
  return row(
    [...before.map(place), ...text, ...after.map(place)],
    width,
    8,
    style.alignment,
    context.isRtl,
  );
}

function labeled(node: SyntaxNode, width: number, context: Context, control: Box): Box {
  if (isLabelHidden(node)) {
    return control;
  }
  const label = textBox(textOf(node), width, { size: "sm", bold: true, isRtl: context.isRtl });
  return column([label, control], Math.max(width, control.width), 4, "start", context.isRtl);
}

function withLabel(mark: Box, node: SyntaxNode, width: number, context: Context): Box {
  if (isLabelHidden(node)) {
    return mark;
  }
  const label = textBox(textOf(node), Math.max(8, width - mark.width - 8), {
    isRtl: context.isRtl,
  });
  return row([mark, label], mark.width + 8 + label.width, 8, "start", context.isRtl);
}

function field(node: SyntaxNode, width: number, height: number, context: Context): Box {
  const placeholder = attribute(node, "placeholder");
  const box = buildPinned(
    node,
    width,
    context,
    (inner) => {
      const text =
        placeholder === undefined
          ? undefined
          : textBox(placeholder, Math.max(8, inner - 24), {
              color: colors.muted,
              isRtl: context.isRtl,
            });
      return shape(
        inner,
        Math.max(height, (text?.height ?? 0) + 16),
        (x, y) => text?.draw(context.isRtl ? x + inner - 12 - text.width : x + 12, y + 8) ?? "",
      );
    },
    rectangle,
  );
  context.fields.push(box.width);
  return box;
}

function buildTextArea(node: SyntaxNode, width: number, context: Context): Box {
  const lines = attribute(node, "lines")?.split("-")[0];
  return field(node, width, lines === undefined ? 76 : Number(lines) * lineHeight + 14, context);
}

function buildInput(node: SyntaxNode, width: number, context: Context): Box {
  const slots = numberOf(node, "slots");
  if (slots === undefined) {
    return field(node, width, controlHeight, context);
  }
  const box = buildPinned(node, width, context, (inner) => buildSlots(node, slots, inner, context));
  context.fields.push(box.width);
  return box;
}

function buildSlots(node: SyntaxNode, slots: number, width: number, context: Context): Box {
  const size = clamp((width - (slots - 1) * 8) / slots, 12, 36);
  const placeholder = attribute(node, "placeholder") ?? "";
  const characters = [...placeholder];
  const fits = characters.length <= slots;
  const slotBoxes = Array.from({ length: slots }, (_, index) => {
    const slot = rectangle(size, 40);
    const character = fits ? characters[index] : undefined;
    return character === undefined ? slot : centered(slot, character, context);
  });
  const hasRtlText = /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(placeholder);
  const boxes = row(
    context.isRtl && !hasRtlText ? slotBoxes.toReversed() : slotBoxes,
    width,
    8,
    "start",
    context.isRtl,
  );
  if (fits) {
    return boxes;
  }
  const hint = textBox(placeholder, width, {
    size: "sm",
    color: colors.muted,
    isRtl: context.isRtl,
  });
  return column([boxes, hint], width, 4, "start", context.isRtl);
}

function buildSelect(node: SyntaxNode, width: number, context: Context): Box {
  const control = field(node, width, controlHeight, context);
  const closed = shape(width, control.height, (x, y) => {
    const left = context.isRtl ? x + 12 : x + width - 24;
    return (
      control.draw(x, y) +
      tag("path", { d: `M${left} ${y + 15}l5 5l5 -5`, fill: "none", stroke: colors.ink })
    );
  });
  const options = node.children.map((option) => buildOption(option, width, context, false));
  const list = column(options, width, 2, "start", context.isRtl);
  return options.length === 0 ? closed : column([closed, list], width, 6, "start", context.isRtl);
}

function buildOption(node: SyntaxNode, width: number, context: Context, hasMark = true): Box {
  const mark = hasMark
    ? circle(18)
    : shape(18, 12, (x, y) =>
        tag("line", { x1: x + 6, y1: y + 6, x2: x + 12, y2: y + 6, stroke: colors.line }),
      );
  const content = buildInline(node, Math.max(8, width - 26), context, {
    isUnderlined: false,
    alignment: "start",
  });
  const option = row([mark, content], width, 8, "start", context.isRtl);
  return isLabelHidden(node) ? named(option, textOf(node)) : option;
}

function switchMark(): Box {
  return shape(38, 22, (x, y) =>
    [
      tag("rect", { ...outline, x, y, width: 38, height: 22, rx: 11, fill: colors.soft }),
      tag("circle", { ...outline, cx: x + 11, cy: y + 11, r: 8 }),
    ].join(""),
  );
}

function buildSlider(node: SyntaxNode, width: number, context: Context): Box {
  const share = (numberOf(node, "value") ?? 50) / 100;
  const position = (width - 16) * (context.isRtl ? 1 - share : share);
  return shape(width, 18, (x, y) =>
    [
      tag("line", { x1: x, y1: y + 9, x2: x + width, y2: y + 9, stroke: colors.line }),
      tag("circle", { ...outline, cx: x + 8 + position, cy: y + 9, r: 7 }),
    ].join(""),
  );
}

function buildProgress(node: SyntaxNode, width: number, context: Context): Box {
  const value = numberOf(node, "value");
  if (value === undefined) {
    const spinner = shape(20, 20, (x, y) =>
      tag("path", {
        d: `M${x + 10} ${y + 2}a8 8 0 1 1 -8 8`,
        fill: "none",
        stroke: colors.ink,
        "stroke-width": 2,
      }),
    );
    return withLabel(spinner, node, width, context);
  }
  const filled = (width * value) / 100;
  const bar = shape(width, 8, (x, y) =>
    [
      tag("rect", { x, y, width, height: 8, rx: 4, fill: colors.soft }),
      tag("rect", {
        x: context.isRtl ? x + width - filled : x,
        y,
        width: filled,
        height: 8,
        rx: 4,
        fill: colors.line,
      }),
    ].join(""),
  );
  return labeled(node, width, context, bar);
}

function buildCalendar(context: Context): Box {
  const weeks = Array.from({ length: 5 }, (_, week) =>
    row(
      Array.from({ length: 7 }, (_unused, day) => {
        const date = week * 7 + day + 1;
        return centered(
          shape(28, 24, () => ""),
          date > 31 ? "" : String(date),
          context,
        );
      }),
      7 * 28,
      0,
      "start",
      context.isRtl,
    ),
  );
  return framed(column(weeks, 7 * 28, 2, "start", context.isRtl), 12);
}

const barHeights = [0.45, 0.7, 0.55, 0.85, 0.6, 1, 0.75];

function buildChart(node: SyntaxNode, width: number): Box {
  const height = clamp(width / 2.5, 48, 200);
  const inner = { width: width - 24, height: height - 24 };
  return shape(width, height, (x, y) => {
    const left = x + 12;
    const bottom = y + height - 12;
    return rectangle(width, height).draw(x, y) + drawSeries(attribute(node, "kind") ?? "bar");

    function drawSeries(kind: string): string {
      const step = inner.width / barHeights.length;
      if (kind === "pie") {
        const radius = inner.height / 2;
        const center = { x: x + width / 2, y: y + height / 2 };
        return [
          tag("circle", { ...outline, cx: center.x, cy: center.y, r: radius, fill: colors.soft }),
          tag("path", {
            d: `M${center.x} ${center.y}V${center.y - radius}A${radius} ${radius} 0 0 1 ${center.x + radius} ${center.y}Z`,
            fill: colors.line,
          }),
        ].join("");
      }
      if (kind === "bar") {
        return barHeights
          .map((share, index) =>
            tag("rect", {
              x: left + index * step + step * 0.15,
              y: bottom - inner.height * share,
              width: step * 0.7,
              height: inner.height * share,
              fill: colors.line,
            }),
          )
          .join("");
      }
      const points = barHeights.map(
        (share, index) =>
          `${left + (index * inner.width) / (barHeights.length - 1)} ${bottom - inner.height * share}`,
      );
      return [
        kind === "area"
          ? tag("path", {
              d: `M${left} ${bottom}L${points.join("L")}L${left + inner.width} ${bottom}Z`,
              fill: colors.soft,
            })
          : "",
        tag("path", {
          d: `M${points.join("L")}`,
          fill: "none",
          stroke: colors.ink,
          "stroke-width": 1.5,
        }),
      ].join("");
    }
  });
}
