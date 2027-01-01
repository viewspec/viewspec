import { describe, expect, it } from "vitest";
import { parseViewLayout, type Diagnostic } from "./index.js";

function diagnose(body: string): Diagnostic[] {
  return parseViewLayout(`screen "Test"\n\nView\n${body}\n`).diagnostics;
}

function codes(body: string): string[] {
  return diagnose(body).map((diagnostic) => diagnostic.code);
}

describe("ViewLayout vocabulary", () => {
  it.each([
    '  Divider\n  Divider "Or continue with"',
    '  Overlay "Edit profile" placement=right\n    Input "Name" placeholder="Pedro Duarte"',
    '  Table "Invoices" label=hidden\n    Row header\n      Text "Number"\n    Row\n      Text "INV001"',
    '  Tabs\n    Tab "Overview"\n      Text "12 projects"',
    '  Radio "Plan"\n    Option "Monthly"',
    '  Button "Send" label=hidden\n    Icon "arrow-up"',
    '  Image "Photo" ratio=16:9 width=full',
    "  Stack row between gap=none\n    Skeleton shape=circle",
    '  Progress "Uploading" value=100\n  Slider "Volume" value=0',
    '  TextArea "Message" lines=1-6\n    Button "Send" pin=bottom-right\n    Text "0/280" pin=bottom-left',
    '  Scroll vertical height=md follow=end snap peek\n    Button "Newest" pin=bottom',
    '  Table "A"\n    Row header pin=top\n      Text "B" pin=left lines=1',
    '  Overlay "Menu" placement=anchor width=anchor',
    '  Text "He said \\"hello\\" twice"',
    '  Text "3 unread" label=hidden size=sm width=full lines=2 pin=top',
    '  Input "A"\n    Text "B" label=hidden',
    '  TextArea "A"\n    Text "B" label=hidden',
  ])("accepts %s", (body) => {
    expect(diagnose(body)).toEqual([]);
  });

  it.each([
    ["unknown attribute", '  Stack column gpa=md\n    Text "A"', "vl.attribute.unknown"],
    ["attribute of another element", '  Text "A" columns=2', "vl.attribute.unknown"],
    ["value outside the list", "  Stack column gap=huge", "vl.attribute.value"],
    ["missing value", "  Stack column gap", "vl.attribute.value"],
    ["value on a flag", "  Stack column center=yes", "vl.attribute.value"],
    ["number above the range", '  Progress "Upload" value=101', "vl.attribute.value"],
    ["number below the range", "  Grid columns=0", "vl.attribute.value"],
    ["malformed ratio", '  Image "Photo" ratio=wide', "vl.attribute.value"],
    ["label=visible on a text", '  Text "A" label=visible', "vl.attribute.value"],
    ["pin to no side", '  Button "A" pin=middle', "vl.attribute.value"],
    ["pin on hidden content", '  Overlay "A" pin=top', "vl.attribute.unknown"],
    ["button in a field without a pin", '  Input "A"\n    Button "B"', "vl.pin.required"],
    ["text in a field without a pin", '  Input "A"\n    Text "B"', "vl.pin.required"],
    ["text in a text area without a pin", '  TextArea "A"\n    Text "B"', "vl.pin.required"],
    [
      "button with a hidden label in a field without a pin",
      '  Input "A"\n    Button "B" label=hidden',
      "vl.pin.required",
    ],
    ["field in a field", '  Input "A"\n    Input "B" pin=right', "vl.child.position"],
    ["growing text", '  Text "A" lines=1-3', "vl.attribute.value"],
    ["lines that shrink", '  TextArea "A" lines=6-1', "vl.attribute.value"],
    ["no lines", '  Text "A" lines=0', "vl.attribute.value"],
    ["height limit outside Scroll", "  Card height=md", "vl.attribute.value"],
    ["anchor width outside Overlay", "  Card width=anchor", "vl.attribute.value"],
    ["anchor width without an anchor", '  Overlay "A" width=anchor', "vl.overlay.anchor"],
    ["unquoted placeholder", '  Input "Email" placeholder=name', "vl.attribute.value"],
    ["repeated attribute", "  Stack column gap=sm gap=lg", "vl.attribute.duplicate"],
    ["two alignments", "  Stack column start end", "vl.attribute.duplicate"],
    ["missing direction", "  Stack gap=md", "vl.stack.direction"],
    ["missing scroll direction", "  Scroll", "vl.scroll.direction"],
    ["child of a leaf", '  Text "A"\n    Text "B"', "vl.child.position"],
    ["option outside a choice", '  Option "A"', "vl.child.position"],
    ["overlay inside a stack", '  Stack column\n    Overlay "A"', "vl.child.position"],
    ["text on a container", '  Card "Title"', "vl.text.unexpected"],
    ["missing text", "  Button", "string.quoted"],
    ["Progress without a name", "  Progress value=40", "string.quoted"],
    ["unterminated text", '  Button "Save', "string.unterminated"],
    ["empty text on a control", '  Button ""', "vl.text.empty"],
    ["indentation with no-break spaces", '\u00a0\u00a0Text "A"', "indent.character"],
  ])("rejects %s", (_name, body, code) => {
    expect(codes(body)).toEqual([code]);
  });

  it("does not repeat an error for the children of an unknown element", () => {
    expect(codes('  Panel\n    Text "A"')).toEqual(["vl.keyword.unknown"]);
  });

  it("reports the exact range of the wrong word", () => {
    expect(diagnose("  Stack column gpa=md")).toMatchObject([{ line: 4, column: 16, length: 6 }]);
  });
});

describe("ViewLayout fixes", () => {
  it.each([
    ["element name", '  Buton "Save"', { column: 3, length: 5, text: "Button" }],
    ["element case", '  textarea "Notes"', { column: 3, length: 8, text: "TextArea" }],
    ["attribute name", "  Stack column gpa=md", { column: 16, length: 3, text: "gap" }],
    ["attribute value", "  Stack column gap=lgg", { column: 20, length: 3, text: "lg" }],
    ["unquoted text", "  Button Save now", { column: 10, length: 8, text: '"Save now"' }],
    [
      "unquoted text before attributes",
      "  Text Hello size=lg",
      { column: 8, length: 5, text: '"Hello"' },
    ],
    ["tab indentation", '\tText "A"', { column: 1, length: 1, text: "  " }],
  ])("suggests a replacement for a wrong %s", (_name, body, fix) => {
    expect(diagnose(body).find((diagnostic) => diagnostic.fix)?.fix).toMatchObject(fix);
  });

  it("offers no replacement when nothing is similar", () => {
    expect(diagnose('  Accordion "A"')[0]?.fix).toBeUndefined();
  });
});

it("accepts an empty Text, such as an empty table cell", () => {
  expect(codes('  Text ""')).toEqual([]);
});

it("reports a second screen or summary line", () => {
  const { diagnostics } = parseViewLayout('screen "A"\n\nscreen "B"\n\nView\n');
  expect(diagnostics).toMatchObject([{ code: "vl.keyword.duplicate", line: 3 }]);
});
