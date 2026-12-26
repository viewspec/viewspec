import { escapeXml, fontSizes, measureText, wrapText, type TextSize } from "./text.js";

/** A measured piece of the drawing that can be placed anywhere. */
export interface Box {
  width: number;
  height: number;
  draw: (x: number, y: number) => string;
}

export type Alignment = "start" | "center" | "end" | "between" | "around";

export const colors = {
  paper: "#ffffff",
  ink: "#18181b",
  muted: "#52525b",
  line: "#71717a",
  soft: "#e4e4e7",
} as const;

type Attributes = Readonly<Record<string, string | number>>;

const lineHeight = 1.45;
const tallHeight = 120;

export function tag(name: string, attributes: Attributes): string {
  return `<${name}${serialize(attributes)}/>`;
}

function serialize(attributes: Attributes): string {
  return Object.entries(attributes)
    .map(([key, value]) => ` ${key}="${typeof value === "number" ? round(value) : value}"`)
    .join("");
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

export function shape(width: number, height: number, draw: (x: number, y: number) => string): Box {
  return { width, height, draw };
}

export function rectangle(width: number, height: number, attributes: Attributes = {}): Box {
  return shape(width, height, (x, y) =>
    tag("rect", { ...outline, x, y, rx: 6, ...attributes, width, height }),
  );
}

export const outline: Attributes = { fill: colors.paper, stroke: colors.line };

export interface TextStyle {
  size?: TextSize;
  color?: string;
  bold?: boolean;
  underline?: boolean;
  align?: "start" | "center";
  /** Longer text ends in `…`. */
  maxLines?: number;
  isRtl: boolean;
}

export function textBox(text: string, maxWidth: number, style: TextStyle): Box {
  const { size = "md", color = colors.ink, isRtl, align = "start" } = style;
  const lines = limitLines(wrapText(text, size, maxWidth), size, maxWidth, style.maxLines);
  const fontSize = fontSizes[size];
  const width = Math.min(maxWidth, Math.max(...lines.map((line) => measureText(line, size))));
  const step = fontSize * lineHeight;
  const attributes: Attributes = {
    "font-size": fontSize,
    fill: color,
    ...(style.bold === true ? { "font-weight": 600 } : {}),
    ...(style.underline === true ? { "text-decoration": "underline" } : {}),
    ...(align === "center" ? { "text-anchor": "middle" } : {}),
    ...(isRtl ? { direction: "rtl" } : {}),
  };
  return shape(width, lines.length * step, (x, y) =>
    lines
      .map((line, index) => {
        const left = align === "center" ? x + width / 2 : isRtl ? x + width : x;
        const baseline = y + index * step + fontSize * 1.08;
        return `<text${serialize({ x: left, y: baseline, ...attributes })}>${escapeXml(line)}</text>`;
      })
      .join(""),
  );
}

function limitLines(lines: string[], size: TextSize, width: number, limit = Infinity): string[] {
  if (lines.length <= limit) {
    return lines;
  }
  const last = [...(lines[limit - 1] ?? "")];
  while (last.length > 0 && measureText(`${last.join("")}…`, size) > width) {
    last.pop();
  }
  return [...lines.slice(0, limit - 1), `${last.join("").trimEnd()}…`];
}

/** Shows only a part of a box, which starts at `left` and `top` inside it. */
export function clipped(
  box: Box,
  width: number,
  height: number,
  { left = 0, top = 0 }: { left?: number; top?: number } = {},
): Box {
  return shape(
    width,
    height,
    (x, y) =>
      `<svg${serialize({ x, y, width, height, viewBox: [x, y, width, height].map(round).join(" ") })}>${box.draw(x - left, y - top)}</svg>`,
  );
}

export function named(box: Box, name: string): Box {
  return { ...box, draw: (x, y) => `<g><title>${escapeXml(name)}</title>${box.draw(x, y)}</g>` };
}

/** Stacks boxes from top to bottom inside `minWidth`, or more when a box is wider. */
export function column(
  boxes: readonly Box[],
  minWidth: number,
  gap: number,
  alignment: Alignment,
  isRtl: boolean,
): Box {
  const width = Math.max(minWidth, ...boxes.map((box) => box.width));
  let height = 0;
  const placed = boxes.map((box) => {
    const top = height === 0 ? 0 : height + gap;
    height = top + box.height;
    const free = width - box.width;
    const start = isRtl ? free : 0;
    const left = alignment === "center" ? free / 2 : alignment === "end" ? free - start : start;
    return { box, left, top };
  });
  return shape(width, height, (x, y) =>
    placed.map(({ box, left, top }) => box.draw(x + left, y + top)).join(""),
  );
}

/**
 * Places boxes on one line inside `minWidth`, or more when they need it. They
 * are centered vertically unless one of them is tall.
 */
export function row(
  boxes: readonly Box[],
  minWidth: number,
  gap: number,
  alignment: Alignment,
  isRtl: boolean,
): Box {
  const height = Math.max(0, ...boxes.map((box) => box.height));
  const used = boxes.reduce((sum, box) => sum + box.width, 0) + gap * Math.max(0, boxes.length - 1);
  const width = Math.max(minWidth, used);
  const free = width - used;
  const spacing =
    alignment === "between" && boxes.length > 1
      ? free / (boxes.length - 1)
      : alignment === "around"
        ? free / Math.max(1, boxes.length)
        : 0;
  let left =
    alignment === "center"
      ? free / 2
      : alignment === "end"
        ? free
        : alignment === "around"
          ? spacing / 2
          : 0;
  const placed = boxes.map((box) => {
    const start = left;
    left += box.width + gap + spacing;
    return {
      box,
      left: isRtl ? width - start - box.width : start,
      top: height > tallHeight ? 0 : (height - box.height) / 2,
    };
  });
  return shape(width, height, (x, y) =>
    placed.map(({ box, left: offset, top }) => box.draw(x + offset, y + top)).join(""),
  );
}

/** Adds a border around a box. */
export function framed(content: Box, padding: number, attributes: Attributes = {}): Box {
  const width = content.width + padding * 2;
  const height = content.height + padding * 2;
  const frame = rectangle(width, height, attributes);
  return shape(width, height, (x, y) => frame.draw(x, y) + content.draw(x + padding, y + padding));
}

/**
 * Fits widths into `available` by shrinking only the widest ones, so short
 * buttons keep their size and long text wraps.
 */
export function shrinkToFit(widths: readonly number[], available: number): number[] {
  if (widths.reduce((sum, width) => sum + width, 0) <= available) {
    return [...widths];
  }
  let remaining = Math.max(0, available);
  let count = widths.length;
  let limit = remaining / Math.max(1, count);
  for (const width of widths.toSorted((left, right) => left - right)) {
    limit = remaining / count;
    if (width > limit) {
      break;
    }
    remaining -= width;
    count -= 1;
  }
  return widths.map((width) => Math.min(width, limit));
}
