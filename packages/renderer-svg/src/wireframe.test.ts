import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { parseViewLayout, readAttribute, walkNodes } from "@viewspec/core";
import { describe, expect, it } from "vitest";
import { renderWireframe } from "./index.js";
import { fontSizes, measureText, type TextSize } from "./text.js";

const examples = fileURLToPath(new URL("../../../examples/", import.meta.url));
const inventory = JSON.parse(
  readFileSync(resolve(examples, "shadcn/inventory.json"), "utf8"),
) as Record<"components" | "homeCards", string[]>;

interface Label {
  text: string;
  x: number;
  y: number;
}

function render(body: string): string {
  return renderWireframe(parseViewLayout(`screen "Test"\n\nView\n${body}\n`));
}

function decode(text: string): string {
  return text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");
}

/** Reads the drawn words with their positions, in drawing order. */
function labels(svg: string): Label[] {
  return [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map(
    ([, x, y, text]) => ({ text: decode(text ?? ""), x: Number(x), y: Number(y) }),
  );
}

/** Estimates the left and right edge of every drawn line of text. */
function textEdges(svg: string): number[][] {
  return [
    ...svg.matchAll(/<text x="([\d.]+)"[^>]*? font-size="(\d+)"([^>]*)>([^<]*)<\/text>/g),
  ].map(([, x, size, rest = "", text = ""]) => {
    const name = Object.entries(fontSizes).find(([, value]) => value === Number(size))?.[0];
    const width = name === undefined ? 0 : measureText(decode(text), name as TextSize);
    const share = rest.includes("middle") ? 0.5 : rest.includes("rtl") ? 1 : 0;
    return [Number(x) - width * share, Number(x) + width * (1 - share)];
  });
}

function find(svg: string, text: string): Label {
  const label = labels(svg).find((item) => item.text === text);
  if (label === undefined) {
    throw new Error(`"${text}" is not drawn`);
  }
  return label;
}

/** Reads the width of the first rect whose `width` follows the given attribute. */
function rectWidth(svg: string, attribute: string): number {
  const width = svg.match(new RegExp(`<rect[^>]* ${attribute} width="([\\d.]+)"`))?.[1];
  if (width === undefined) {
    throw new Error(`no rect with ${attribute} is drawn`);
  }
  return Number(width);
}

const anchorOverlay =
  'Overlay "Countries" placement=anchor width=anchor label=hidden\n    Button "Kenya"';

describe("wireframe layout", () => {
  it("places a column from top to bottom at the same left edge", () => {
    const svg = render('  Stack column gap=md\n    Text "First"\n    Text "Second"');
    expect(find(svg, "Second").y).toBeGreaterThan(find(svg, "First").y);
    expect(find(svg, "Second").x).toBe(find(svg, "First").x);
  });

  it("places a row from left to right on the same line", () => {
    const svg = render('  Stack row gap=md\n    Text "First"\n    Text "Second"');
    expect(find(svg, "Second").x).toBeGreaterThan(find(svg, "First").x);
    expect(find(svg, "Second").y).toBe(find(svg, "First").y);
  });

  it.each([
    ["a radio option", 'Radio "Plan" label=hidden\n      Option "Monthly"', "Monthly"],
    ["a table title", 'Table "Recent payments"\n      Row\n        Text "A"', "Recent payments"],
    [
      "a long option",
      'Select "Plan" label=hidden\n      Option "Billed every month until cancelled"',
      "Billed every month until cancelled",
    ],
    ["a list item", 'List\n      Text "Review examples"', "Review examples"],
    ["a list title", 'List "Recent activity"\n      Text "A"', "Recent activity"],
    [
      "the text of a button with a hidden label",
      'Button "Team" label=hidden\n      Text "Ada"',
      "Ada",
    ],
  ])("keeps %s in a row on one line", (_name, element, text) => {
    const svg = render(`  Stack row\n    ${element}\n    Button "Next"`);
    expect(find(svg, text).text).toBe(text);
  });

  it("mirrors a row when the screen is read from right to left", () => {
    const svg = renderWireframe(
      parseViewLayout(
        'screen "Test"\n\nView reading=rtl\n  Stack row\n    Text "First"\n    Text "Second"\n',
      ),
    );
    expect(find(svg, "Second").x).toBeLessThan(find(svg, "First").x);
  });

  it("aligns text, narrow controls, and slider values to the right in a right-to-left screen", () => {
    const draw = (reading: string): string =>
      renderWireframe(
        parseViewLayout(
          `screen "Test"\n\nView reading=${reading}\n  Text "Text"\n  Button "Button"\n  Slider "Volume" value=0\n`,
        ),
      );
    const [ltr, rtl] = [draw("ltr"), draw("rtl")];
    expect(find(ltr, "Text").x).toBe(48);
    expect(find(rtl, "Text").x).toBe(48 + 312);
    expect(find(rtl, "Button").x).toBeGreaterThan(48 + 156);
    const handle = (svg: string): number => Number(svg.match(/<circle[^>]* cx="([\d.]+)"/)?.[1]);
    expect(handle(ltr)).toBeLessThan(handle(rtl));
  });

  it("writes the text of a divider between the parts of a row", () => {
    const svg = render('  Stack row\n    Text "A"\n    Divider "or"\n    Text "B"');
    expect(find(svg, "or").x).toBeGreaterThan(find(svg, "A").x);
    expect(find(svg, "or").x).toBeLessThan(find(svg, "B").x);
  });

  it("draws a divider across a centered column", () => {
    const svg = render('  Stack column center\n    Input "Name"\n    Divider');
    const [, start, end] = svg.match(/<line x1="([\d.]+)"[^>]* x2="([\d.]+)"/) ?? [];
    expect(Number(end) - Number(start)).toBe(312);
  });

  it("draws menu lines only for the buttons of a list or menu", () => {
    const fill = (body: string): string | undefined =>
      render(body).match(/<rect fill="(#\w+)"[^>]* height="(?:28|3[0-9.]+)"\/>/)?.[1];
    expect(fill('  List\n    Button "Buy"')).toBe("#ffffff");
    expect(fill('  List\n    Card\n      Stack row\n        Button "Buy"')).toBe("#e4e4e7");
  });

  it("puts the first icon of a button before its label and the others after it", () => {
    const svg = render('  Button "Open"\n    Icon "search"\n    Icon "x"');
    const order = [...svg.matchAll(/>(search|x|Open)</g)].map(([, text]) => text);
    expect(order).toEqual(["search", "Open", "x"]);
  });

  it("gives rare wide characters as much room as common ones", () => {
    const width = (text: string): number => measureText(text, "md");
    expect(width("𠮷")).toBe(width("吉"));
  });

  it("moves the content of a row to the end", () => {
    const start = render('  Stack row\n    Text "Only"');
    const end = render('  Stack row end\n    Text "Only"');
    expect(find(end, "Only").x).toBeGreaterThan(find(start, "Only").x);
  });

  it.each(["Text", "Switch", "Checkbox"])(
    "gives a %s with full width the remaining space of a row",
    (keyword) => {
      const draw = (reading: string, width: string): string =>
        renderWireframe(
          parseViewLayout(
            `screen "Test"\n\nView reading=${reading}\n  Stack row\n    ${keyword} "Name"${width}\n    Text "Edit"\n`,
          ),
        );
      const edit = measureText("Edit", "md");
      const ltr = draw("ltr", " width=full");
      expect(find(ltr, "Edit").x).toBeCloseTo(48 + 312 - edit, 0);
      expect(find(ltr, "Name").x).toBe(find(draw("ltr", ""), "Name").x);
      const rtl = draw("rtl", " width=full");
      expect(find(rtl, "Edit").x).toBeCloseTo(48 + edit, 0);
      expect(find(rtl, "Name").x).toBe(find(draw("rtl", ""), "Name").x);
    },
  );

  it("starts a new grid row after the last column", () => {
    const svg = render('  Grid columns=2\n    Text "A"\n    Text "B"\n    Text "C"');
    expect(find(svg, "B").y).toBe(find(svg, "A").y);
    expect(find(svg, "C").x).toBe(find(svg, "A").x);
    expect(find(svg, "C").y).toBeGreaterThan(find(svg, "A").y);
  });

  it("draws an overlay below the screen, with its placement", () => {
    const svg = render(
      '  Button "Open"\n  Overlay "Edit profile" placement=right\n    Text "Name"',
    );
    expect(find(svg, "Overlay · right").y).toBeGreaterThan(find(svg, "Open").y);
    expect(find(svg, "Name").y).toBeGreaterThan(find(svg, "Edit profile").y);
  });

  it.each([
    [
      "Input",
      'Input "Country" placeholder="Type a country"\n    Icon "search" pin=left\n    Button "Clear" label=hidden pin=right\n      Icon "x"',
    ],
    ["TextArea", 'TextArea "Country"'],
    ["Select", 'Select "Country"\n    Option "Kenya"'],
  ])("draws an overlay with width=anchor as wide as the only %s of the screen", (_name, field) => {
    const svg = render(`  ${field}\n  ${anchorOverlay}`);
    const frame = rectWidth(svg, 'rx="6"');
    const panel = rectWidth(svg, 'stroke-dasharray="6 4"');
    expect(panel).toBe(frame);
  });

  it.each([
    ["no field", 'Button "Open"'],
    ["two fields", 'Input "Country"\n  Input "City"'],
  ])("keeps an overlay with width=anchor at its own width on a screen with %s", (_name, body) => {
    const svg = render(`  ${body}\n  ${anchorOverlay}`);
    expect(rectWidth(svg, 'stroke-dasharray="6 4"')).toBe(272);
  });

  it("keeps an overlay with width=anchor at its own width when another overlay has a second field", () => {
    const svg = render(
      `  Input "Country"\n  ${anchorOverlay}\n  Overlay "Dialog"\n    Input "Name"`,
    );
    expect(rectWidth(svg, 'stroke-dasharray="6 4"')).toBe(272);
  });

  it("draws an overlay with width=anchor as wide as a field drawn after it in a later tab", () => {
    const svg = render(
      '  Tabs\n    Tab "One"\n      Text "First panel"\n    Tab "Two"\n      Input "Country"\n  Overlay "Countries" placement=anchor width=anchor label=hidden\n    Text "Kenya"',
    );
    const frame = rectWidth(svg, 'rx="6"');
    const panel = rectWidth(svg, 'stroke-dasharray="6 4"');
    expect(panel).toBe(frame);
  });

  it.each([
    ["slots=6", 312],
    ["slots=12 width=sm", 232],
  ])(
    "draws an overlay with width=anchor as wide as the whole box of the only Input with %s",
    (attributes, width) => {
      const svg = render(`  Input "Code" ${attributes}\n  ${anchorOverlay}`);
      expect(rectWidth(svg, 'stroke-dasharray="6 4"')).toBe(width);
    },
  );

  it("draws an overlay with width=anchor as wide as the only field when it is in another overlay", () => {
    const svg = render(
      `  Button "Open"\n  ${anchorOverlay}\n  Overlay "Dialog" width=sm\n    Input "Name"`,
    );
    expect(rectWidth(svg, 'stroke-dasharray="6 4"')).toBe(220);
  });

  it.each(["Input", "TextArea", "Select"])(
    "keeps an overlay with width=anchor at its own width when the only field is a %s inside it",
    (keyword) => {
      const svg = render(
        `  Button "Open"\n  Overlay "Countries" placement=anchor width=anchor label=hidden\n    Stack column\n      ${keyword} "Search"\n    Button "Kenya"`,
      );
      expect(rectWidth(svg, 'stroke-dasharray="6 4"')).toBe(272);
    },
  );

  it("draws the first tab in place and the others below the screen", () => {
    const svg = render(
      '  Tabs\n    Tab "One"\n      Text "First panel"\n    Tab "Two"\n      Text "Second panel"',
    );
    expect(find(svg, "Tab · Two").y).toBeGreaterThan(find(svg, "First panel").y);
    expect(find(svg, "Second panel").y).toBeGreaterThan(find(svg, "Tab · Two").y);
  });

  it("breaks long text into lines that stay inside the picture", () => {
    const words = Array.from({ length: 80 }, (_, index) => `word${index}`).join(" ");
    const svg = render(`  Card\n    Text "${words}"`);
    const lines = labels(svg).filter(({ text }) => text.startsWith("word"));
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map(({ text }) => text).join(" ")).toBe(words);
    const card = Number(svg.match(/<rect[^>]* rx="10" width="([\d.]+)"/)?.[1]);
    const left = find(svg, lines[0]?.text ?? "").x;
    expect(textEdges(svg).filter(([, right = 0]) => right > left + card - 32)).toEqual([]);
  });

  it("breaks text that has no spaces", () => {
    const svg = render(`  Text "${"가나다라".repeat(60)}"`);
    expect(labels(svg).filter(({ text }) => text.includes("가")).length).toBeGreaterThan(1);
  });
});

describe("wireframe words", () => {
  it.each(["Risks", "More", "Next step", "Acme Corp."])(
    "keeps %s on one line in a control",
    (text) => {
      const svg = render(
        `  Checkbox "${text}"\n  Button "${text}"\n    Icon "x"\n  Overlay "Menu" placement=anchor\n    Button "${text}"\n      Badge "⌘1"`,
      );
      expect(labels(svg).filter((label) => label.text === text)).toHaveLength(3);
    },
  );

  it("starts a short column at the top when the column beside it is tall", () => {
    const lines = Array.from({ length: 12 }, (_, index) => `      Text "Line ${index}"`).join("\n");
    const svg = render(`  Stack row\n    Stack column\n${lines}\n    Text "Beside"`);
    expect(find(svg, "Beside").y).toBeLessThanOrEqual(find(svg, "Line 1").y);
  });
});

describe("wireframe content", () => {
  it("keeps a hidden label out of the drawing but names the element", () => {
    const svg = render('  Button "Close" label=hidden\n    Icon "x"');
    expect(labels(svg).map(({ text }) => text)).not.toContain("Close");
    expect(svg).toContain("<title>Close</title>");
  });

  it("escapes markup in visible text", () => {
    const svg = render('  Text "<script>alert(1)</script> & \\"quotes\\""');
    expect(svg).not.toContain("<script>");
    expect(labels(svg).map(({ text }) => text)).toContain('<script>alert(1)</script> & "quotes"');
  });

  it("draws a larger filled part for a larger value", () => {
    const filled = (value: number): number =>
      Number(
        render(`  Progress "Upload" value=${value}`).match(
          / width="([\d.]+)" height="8" rx="4" fill="#71717a"/,
        )?.[1],
      );
    expect(filled(75)).toBeCloseTo(filled(25) * 3);
  });

  it("draws one box per slot", () => {
    expect(render('  Input "Code" slots=6').match(/<rect[^>]* height="40"\/>/g)).toHaveLength(6);
  });

  it("writes one character of the placeholder in each slot", () => {
    const svg = render('  Input "Code" label=hidden slots=4 placeholder="12"');
    const drawn = labels(svg).slice(1);
    expect(drawn.map(({ text }) => text)).toEqual(["1", "2"]);
    expect((drawn[1]?.x ?? 0) - (drawn[0]?.x ?? 0)).toBeCloseTo(44);
  });

  it.each([
    ["123", ["1", "2", "3"]],
    ["אבג", ["ג", "ב", "א"]],
  ])("writes %s in reading order in the slots of a right-to-left screen", (text, expected) => {
    const svg = renderWireframe(
      parseViewLayout(
        `screen "Test"\n\nView reading=rtl\n  Input "Code" label=hidden slots=4 placeholder="${text}"\n`,
      ),
    );
    const drawn = labels(svg)
      .slice(1)
      .toSorted((left, right) => left.x - right.x);
    expect(drawn.map((label) => label.text)).toEqual(expected);
  });

  it("writes a placeholder that is longer than the slots below them", () => {
    const svg = render('  Input "Code" slots=4 placeholder="From your email"');
    expect(find(svg, "From your email").y).toBeGreaterThan(find(svg, "Code").y + 40);
  });

  it("refuses a document with errors", () => {
    expect(() => render('  Buton "Save"')).toThrow("vl.keyword.unknown");
  });
});

describe("wireframes of unusual documents", () => {
  const long = "가나다라 마바사 ".repeat(20).trim();
  const cards = Array.from({ length: 40 }, (_, index) => `${"  ".repeat(index + 1)}Card`).join(
    "\n",
  );
  const names = Array.from({ length: 12 }, () => `    Input "${"x".repeat(80)}"`).join("\n");

  it.each([
    ["deep nesting", `${cards}\n${"  ".repeat(41)}Text "Deep"`],
    ["many columns", `  Grid columns=12 gap=lg padding=lg\n${names}`],
    ["many buttons in a row", `  Stack row gap=lg\n${names.replaceAll("Input", "Button")}`],
    ["slots in a narrow cell", `  Grid columns=12\n${'    Input "Code" slots=12\n'.repeat(12)}`],
    ["a long badge in a button", `  Button "Save"\n    Badge "${long}"`],
    ["cards in table cells", `  Table "T"\n    Row\n${"      Card\n        Card\n".repeat(12)}`],
    ["a very wide picture", '  Image "A" ratio=9999:1\n  Image "B" ratio=1:9999'],
    ["an empty screen", ""],
  ])("keeps %s inside the picture", (_name, body) => {
    for (const reading of ["ltr", "rtl"]) {
      const svg = renderWireframe(
        parseViewLayout(`screen "Test"\n\nView reading=${reading}\n${body}\n`),
      );
      const width = Number(svg.match(/viewBox="0 0 (\d+)/)?.[1]);
      const edges = [...svg.matchAll(/<rect[^>]*? x="([^"]+)"[^>]*? width="([^"]+)"/g)].map(
        ([, left, size]) => [Number(left), Number(left) + Number(size), Number(size)],
      );
      expect(edges.length).toBeGreaterThan(0);
      expect(textEdges(svg).filter(([left = 0, right = 0]) => left < 0 || right > width)).toEqual(
        [],
      );
      expect(edges.filter(([left = 0, right = 0]) => left < 0 || right > width)).toEqual([]);
      expect(edges.filter(([, , size = 0]) => size <= 0)).toEqual([]);
    }
  });
});

describe("wireframes of the examples", () => {
  const paths = [
    ...new Set([...inventory.components, ...inventory.homeCards].map((path) => `shadcn/${path}`)),
    "login/login",
    "signup/signup",
    "ecommerce/product-list",
    "ecommerce/create-product",
    "dashboard/operations-dashboard",
    "settings/account-settings",
    "mobile-onboarding/onboarding",
    "kanban/board",
    "error-state/payment-error",
    "patterns/message-composer",
    "patterns/chat",
    "patterns/payments-table",
    "patterns/filter-drawer",
    "patterns/documentation",
    "patterns/hiding-header",
    "patterns/carousel",
    "patterns/contacts",
    "patterns/country-search",
  ];

  it.each(paths)("%s shows every visible text", (path) => {
    const layout = parseViewLayout(readFileSync(resolve(examples, `${path}.vl`), "utf8"));
    const svg = renderWireframe(layout);
    const drawn = labels(svg)
      .map(({ text }) => text)
      .join("")
      .replaceAll(/\s+/g, "");
    const missing: string[] = [];
    walkNodes(layout.nodes, (node) => {
      const text = node.tokens[0]?.quoted;
      const isHidden = node.tokens.some((token) => token.text === "label=hidden");
      const isNamed = ["Icon", "Image", "summary"].includes(node.keyword);
      const expected = [
        ...(text === undefined || isHidden || isNamed ? [] : [text]),
        ...node.tokens.flatMap((token) => readAttribute(token).quoted ?? []),
      ];
      missing.push(...expected.filter((item) => !drawn.includes(item.replaceAll(/\s+/g, ""))));
    });
    expect(missing).toEqual([]);
    expect(svg).not.toMatch(/NaN|undefined|Infinity|="-/);
  });
});

describe("list title", () => {
  it("is drawn above the items unless it is only read aloud", () => {
    const titled = labels(render('  List "Tasks"\n    Text "First"'));
    expect(titled.map(({ text }) => text)).toEqual(["Test", "Tasks", "First"]);
    expect(titled[1]?.y).toBeLessThan(titled[2]?.y ?? 0);
    const hidden = labels(render('  List "Tasks" label=hidden\n    Text "First"'));
    expect(hidden.map(({ text }) => text)).toEqual(["Test", "First"]);
  });
});

describe("pinned and scrolling content", () => {
  const list = (count: number): string =>
    Array.from({ length: count }, (_, index) => `    Text "Item ${index}"`).join("\n");
  const heightOf = (svg: string): number => Number(svg.match(/ height="(\d+)"/)?.[1]);

  it("puts pinned buttons in the corners of a field, below its text", () => {
    const svg = render(
      '  TextArea "Message" placeholder="Ask" lines=1-6\n    Button "Send" pin=bottom-right\n    Button "Add" pin=bottom-left',
    );
    expect(find(svg, "Send").x).toBeGreaterThan(find(svg, "Add").x + 80);
    expect(find(svg, "Send").y).toBe(find(svg, "Add").y);
    expect(find(svg, "Send").y).toBeGreaterThan(find(svg, "Ask").y + 14);
  });

  it("keeps the text of a field between what is pinned beside it", () => {
    const svg = render(
      '  Input "Amount" placeholder="A long example that needs several lines to fit in here"\n    Text "USD" pin=left\n    Button "Clear" pin=right',
    );
    const edges = textEdges(svg).slice(2);
    const [left = [], clear = []] = edges.slice(-2);
    for (const [start = 0, end = 0] of edges.slice(0, -2)) {
      expect(start).toBeGreaterThanOrEqual(left[1] ?? Infinity);
      expect(end).toBeLessThanOrEqual(clear[0] ?? 0);
    }
  });

  it("grows a field with the number of lines", () => {
    const [one, three] = [1, 3].map((lines) =>
      heightOf(render(`  TextArea "A" label=hidden lines=${lines}`)),
    );
    expect(three).toBeGreaterThan((one ?? 0) + 30);
  });

  it("places the pinned children of a Layer at its sides", () => {
    const svg = render(
      '  Layer\n    Image "Map" ratio=1:1 width=lg\n    Text "TL" pin=top-left\n    Text "BR" pin=bottom-right\n    Text "T" pin=top',
    );
    const [topLeft, bottomRight, top] = [find(svg, "TL"), find(svg, "BR"), find(svg, "T")];
    expect(top.y).toBe(topLeft.y);
    expect(top.x).toBeGreaterThan(topLeft.x);
    expect(bottomRight.x).toBeGreaterThan(top.x);
    expect(bottomRight.y).toBeGreaterThan(topLeft.y + 200);
  });

  it("does not mirror a pin in a right-to-left screen", () => {
    const body = 'Layer\n    Image "Map" width=lg\n    Text "A" pin=left\n    Text "B" pin=right';
    const svg = renderWireframe(parseViewLayout(`screen "Test"\n\nView reading=rtl\n  ${body}\n`));
    expect(find(svg, "B").x).toBeGreaterThan(find(svg, "A").x);
  });

  it("cuts off a Scroll at its height, and shows the end when it follows", () => {
    const full = render(`  Scroll vertical\n${list(30)}`);
    const start = render(`  Scroll vertical height=sm\n${list(30)}`);
    const end = render(`  Scroll vertical height=sm follow=end\n${list(30)}`);
    expect(heightOf(start)).toBeLessThan(heightOf(full) / 2);
    expect(heightOf(end)).toBe(heightOf(start));
    expect(find(start, "Item 0").y).toBeGreaterThan(0);
    expect(find(start, "Item 29").y).toBeGreaterThan(heightOf(start));
    expect(labels(end.replaceAll("-", "")).length).toBeGreaterThan(0);
    expect(find(end, "Item 29").y).toBeLessThan(heightOf(end));
  });

  it("does not make a short Scroll taller", () => {
    expect(heightOf(render(`  Scroll vertical height=lg\n${list(2)}`))).toBe(
      heightOf(render(`  Scroll vertical\n${list(2)}`)),
    );
  });

  it("keeps what is pinned to the bottom visible below the cut", () => {
    const svg = render(`  Scroll vertical height=sm\n    Button "Newest" pin=bottom\n${list(30)}`);
    expect(find(svg, "Newest").y).toBeGreaterThan(find(svg, "Item 5").y);
    expect(find(svg, "Newest").y).toBeLessThan(heightOf(svg));
  });

  it.each([
    ["the slots of a code", '  Input "Code" slots=6\n    Button "Paste" pin=right'],
    [
      "a corner and a side",
      '  Input "A" placeholder="Type"\n    Text "Left" pin=left\n    Button "Go" pin=bottom-right',
    ],
    [
      "a narrow field",
      '  Input "A" placeholder="Type" width=sm\n    Button "Find here" pin=left\n    Button "Clear all" pin=right',
    ],
    [
      "a narrow text area",
      '  TextArea "A" placeholder="Type" width=sm\n    Button "Attach a document" pin=bottom-left\n    Button "Send the message" pin=bottom-right',
    ],
    [
      "three at one edge",
      '  TextArea "A" placeholder="Type"\n    Button "Attach a document" pin=bottom-left\n    Button "Ok" pin=bottom\n    Button "Send" pin=bottom-right',
    ],
    [
      "two corners of a low Scroll",
      '  Scroll horizontal peek\n    Stack row\n      Card width=full\n    Button "Share" pin=top-right\n    Button "Next" pin=bottom-right',
    ],
    [
      "many at one edge",
      `  TextArea "A" width=sm\n${"BCDEF"
        .split("")
        .map((name) => `    Button "${name}" pin=bottom-left`)
        .join("\n")}\n    Button "S" pin=bottom-right`,
    ],
    [
      "a narrow Layer",
      '  Layer width=sm\n    Image "Map"\n    Button "Search this area" pin=top-left\n    Button "Show the list" pin=top-right',
    ],
  ])("draws everything without overlap in %s", (_name, body) => {
    for (const reading of ["", " reading=rtl"]) {
      const svg = renderWireframe(parseViewLayout(`screen "Test"\n\nView${reading}\n${body}\n`));
      const words =
        body
          .match(/(?<=(?:Button|Text) ")[^"]+/g)
          ?.join(" ")
          .split(" ") ?? [];
      const drawn = labels(svg);
      expect(words.filter((word) => !drawn.some(({ text }) => text.includes(word)))).toEqual([]);
      const lines = textEdges(svg).map(([left = 0, right = 0], index) => ({
        left,
        right,
        y: drawn[index]?.y ?? 0,
      }));
      const overlaps = lines.filter((line, index) =>
        lines.some(
          (other, position) =>
            position > index &&
            Math.abs(other.y - line.y) < 10 &&
            other.left < line.right - 1 &&
            line.left < other.right - 1,
        ),
      );
      expect(overlaps).toEqual([]);
    }
  });

  it("keeps what is pinned to the top visible while the end is followed", () => {
    const svg = render(
      `  Scroll vertical height=sm follow=end\n    Text "Title" pin=top\n${list(30)}`,
    );
    expect(find(svg, "Title").y).toBeGreaterThan(find(svg, "Test").y);
    expect(find(svg, "Title").y).toBeLessThan(find(svg, "Item 29").y);
  });

  it("leaves the pinned cell of a table in its column", () => {
    const svg = render(
      '  Table "T" label=hidden\n    Row header\n      Text "Name" width=lg\n      Text "Amount" pin=right\n    Row\n      Text "Ken"\n      Text "$3"',
    );
    expect(find(svg, "Amount").x).toBe(find(svg, "$3").x);
  });

  it("limits the lines of a text inside a button", () => {
    const words = "many words ".repeat(30).trim();
    const svg = render(`  Button "Kenya"\n    Text "${words}" lines=1`);
    expect(labels(svg)).toHaveLength(3);
  });

  it("lets the next item peek in beside a pinned button", () => {
    const cards =
      '    Stack row\n      Card width=full\n        Text "One"\n      Card width=full\n        Text "Two"\n    Button "Next" pin=right';
    const svg = render(`  Scroll horizontal peek\n${cards}`);
    expect(find(svg, "Two").x - find(svg, "One").x).toBeGreaterThan(200);
    expect(find(svg, "Next").x).toBeLessThan(Number(svg.match(/ width="(\d+)"/)?.[1]));
  });

  it("lets the next item peek in", () => {
    const cards =
      '    Stack row\n      Card width=full\n        Text "One"\n      Card width=full\n        Text "Two"';
    const svg = render(`  Scroll horizontal snap peek\n${cards}`);
    const width = Number(svg.match(/ width="(\d+)"/)?.[1]);
    expect(find(svg, "Two").x - find(svg, "One").x).toBeGreaterThan(width / 2);
    expect(find(svg, "Two").x).toBeLessThan(width);
  });

  it("ends a text that has more lines than allowed with an ellipsis", () => {
    const words = "many words ".repeat(30).trim();
    const lines = labels(render(`  Text "${words}" lines=2`)).slice(1);
    expect(lines).toHaveLength(2);
    expect(lines[1]?.text).toMatch(/…$/);
    expect(labels(render('  Text "Short" lines=2'))[1]?.text).toBe("Short");
  });
});

describe("hidden text", () => {
  const unseen =
    'Text "Unseen words that only a screen reader reads, long enough to widen their place" label=hidden';
  const without = (body: string): string =>
    body
      .split("\n")
      .filter((line) => !line.includes('"Unseen'))
      .join("\n");

  it.each([
    ["between two texts", `  Stack column\n    Text "First"\n    ${unseen}\n    Text "Second"`],
    [
      "with width=full in a row",
      `  Stack row\n    Text "First"\n    ${unseen} width=full\n    Text "Second"`,
    ],
    ["pinned in a Layer", `  Layer\n    Image "Map"\n    ${unseen} pin=top-left`],
    [
      "pinned below a Scroll",
      `  Scroll vertical\n    Text "First"\n    ${unseen} pin=bottom\n    Text "Second"`,
    ],
    ["pinned in an Input", `  Input "Amount"\n    ${unseen} pin=left`],
  ])("leaves no picture, space, or title for one %s", (_name, body) => {
    expect(render(body)).toBe(render(without(body)));
  });

  it("draws a Stack that holds only one like an empty Stack", () => {
    const body = (child: string): string =>
      `  Stack column\n    Text "First"\n    Stack column padding=md${child}\n    Text "Second"`;
    expect(render(body(`\n      ${unseen}`))).toBe(render(body("")));
  });

  const cards = ["One", "Two"]
    .map((name) => `      Card width=full\n        Text "${name}"`)
    .join("\n");

  it.each([
    ["a Button", `  Button "Save"\n    ${unseen}`],
    ["a Link", `  Link "Help"\n    ${unseen}`],
    ["an Option of a Select", `  Select "Plan"\n    Option "Monthly"\n      ${unseen}`],
    ["an Option of a Radio", `  Radio "Plan"\n    Option "Monthly"\n      ${unseen}`],
    ["a List, without a bullet", `  List\n    Text "First"\n    ${unseen}\n    Text "Second"`],
    ["a TextArea", `  TextArea "Message"\n    ${unseen} pin=bottom-left`],
    [
      "a screen drawn again for a width=anchor Overlay",
      `  Input "Country"\n  ${anchorOverlay}\n  ${unseen}`,
    ],
    [
      "a horizontal Scroll beside the peeked row",
      `  Scroll horizontal peek\n    Stack row\n${cards}\n    ${unseen}`,
    ],
    ["a peeked row", `  Scroll horizontal peek\n    Stack row\n      ${unseen}\n${cards}`],
  ])("adds nothing to the picture for one in %s", (_name, body) => {
    expect(render(body)).toBe(render(without(body)));
  });

  it.each([
    ["like an empty one", "", 'Text ""'],
    ["that keeps its width", " width=lg", 'Text "" width=lg'],
    ["whose size changes nothing", " size=xl", 'Text ""'],
  ])("leaves an empty cell %s in a Table Row", (_name, attributes, empty) => {
    const body = (second: string): string =>
      `  Table "T"\n    Row\n      Text "First"\n      ${second}\n      Text "Third"`;
    const picture = (second: string): string =>
      render(body(second)).replaceAll(/<text [^>]*><\/text>/g, "");
    expect(picture(`${unseen}${attributes}`)).toBe(picture(empty));
  });

  it.each([
    ["an Overlay", `  Button "Open"\n  Overlay "Dialog"\n    Text "Name"\n    ${unseen}`],
    [
      "a later Tab",
      `  Tabs\n    Tab "One"\n      Text "First"\n    Tab "Two"\n      Text "Second"\n      ${unseen}`,
    ],
  ])("leaves one out of %s below the screen", (_name, body) => {
    expect(render(body)).toBe(render(without(body)));
  });
});
