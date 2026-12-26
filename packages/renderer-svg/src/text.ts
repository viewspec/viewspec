export type TextSize = "sm" | "md" | "lg" | "xl";

export const fontSizes: Readonly<Record<TextSize, number>> = { sm: 12, md: 14, lg: 18, xl: 26 };

const widePattern =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3ffff}]|\p{Extended_Pictographic}/u;
const controlPattern = /[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;

const narrowPattern = /[ijltfrI.,:;'|!()[\] ]/;
const broadPattern = /[A-Z@%&—…mw⌘⇧⌥⌃]/;

/** Estimates the drawn width, because the font is chosen by the viewer. */
export function measureText(text: string, size: TextSize): number {
  let units = 0;
  for (const character of text) {
    units += widePattern.test(character)
      ? 1
      : broadPattern.test(character)
        ? 0.75
        : narrowPattern.test(character)
          ? 0.34
          : 0.58;
  }
  return Math.ceil(units * fontSizes[size]);
}

/** Breaks text at spaces, and inside a word only when the word alone is too wide. */
export function wrapText(text: string, size: TextSize, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const part of text.match(/\s*\S+/g) ?? [text]) {
    if (line === "" || measureText(line + part, size) <= width) {
      line += part;
    } else {
      lines.push(line);
      line = part.trimStart();
    }
    while (measureText(line, size) > width) {
      const [head, tail] = splitAtWidth(line, size, width);
      if (tail === "") {
        break;
      }
      lines.push(head);
      line = tail;
    }
  }
  return [...lines, line];
}

function splitAtWidth(text: string, size: TextSize, width: number): [string, string] {
  const characters = [...text];
  let count = 1;
  while (
    count < characters.length &&
    measureText(characters.slice(0, count + 1).join(""), size) <= width
  ) {
    count += 1;
  }
  return [characters.slice(0, count).join(""), characters.slice(count).join("")];
}

export function escapeXml(text: string): string {
  return text
    .replaceAll(controlPattern, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
