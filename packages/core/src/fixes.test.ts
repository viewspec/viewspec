import { describe, expect, it } from "vitest";
import {
  conditions,
  parseViewLayout,
  parseViewSpec,
  validatePair,
  type Diagnostic,
  type Fix,
  type ParseResult,
} from "./index.js";

const pairedLayout = parseViewLayout(
  'screen "Test"\n\nView\n  Input "Email"\n  Button "Save"\n  Overlay "Details"\n    Text "A"\n',
);

function layout(body: string): string {
  return `screen "Test"\n\nView\n${body}\n`;
}

function spec(body: string): string {
  return `screen "Test"\n\n${body}\n\naction save\n`;
}

function parseLayout(source: string): ParseResult {
  return parseViewLayout(source);
}

function pairProblems(result: ParseResult, paired: ParseResult): Diagnostic[] {
  return validatePair(result, "test.vsp", [{ fileName: "test.vl", result: paired }]);
}

function parsePairedSpec(source: string): ParseResult {
  const result = parseViewSpec(source);
  return { ...result, diagnostics: [...result.diagnostics, ...pairProblems(result, pairedLayout)] };
}

function withoutUnused({ diagnostics }: ParseResult): Diagnostic[] {
  return diagnostics.filter(({ code }) => !code.endsWith(".unused"));
}

function applyFix(source: string, fix: Fix): string {
  const breaks = source.match(/\r\n?|\n/g) ?? [];
  const lines = source.split(/\r\n?|\n/);
  if (fix.removesLine) {
    lines.splice(fix.line - 1, 1);
    breaks.splice(fix.line - 1, 1);
    return lines.map((text, index) => text + (breaks[index] ?? "")).join("");
  }
  const line = lines[fix.line - 1] ?? "";
  const start = fix.column - 1;
  lines[fix.line - 1] = line.slice(0, start) + fix.text + line.slice(start + fix.length);
  return lines.map((text, index) => text + (breaks[index] ?? "")).join("");
}

/** Applies the first fix until none is left, and returns what still is wrong. */
function repair(source: string, parse: (source: string) => ParseResult): Diagnostic[] {
  let text = source;
  for (let round = 0; round < 5; round += 1) {
    const { diagnostics } = parse(text);
    const fix = diagnostics.find((diagnostic) => diagnostic.fix)?.fix;
    if (fix === undefined) {
      return diagnostics;
    }
    text = applyFix(text, fix);
  }
  throw new Error(`The fixes never end: ${text}`);
}

describe("applying a fix resolves the problem", () => {
  it.each([
    ["element name", '  Buton "Save"'],
    ["attribute name", "  Stack column gpa=md"],
    ["direction", "  Stack colum gap=md"],
    ["unquoted text", "  Button Save now"],
    ["closing quote", '  Button "Save'],
    ["closing quote before an attribute", '  Button "Save width=full'],
    ["closing quote before a quoted attribute", '  Input "Email placeholder="you"'],
    ["closing quote of an empty attribute", '  Input "Email" placeholder="'],
    ["closing quote after emoji", '  Button "저장 🎉'],
    ["one tab", '\tText "A"'],
    ["several tabs", '  Card\n\t\tText "A"'],
    ["a space before a tab", ' \tText "A"'],
    ["no-break spaces", '\u00a0\u00a0Text "A"'],
    ["an ideographic space", '\u3000Text "A"'],
    ["a tab between words", '  Text\t"A"'],
  ])("in a layout: %s", (_name, body) => {
    expect(parseLayout(layout(body)).diagnostics).not.toEqual([]);
    expect(repair(layout(body), parseLayout)).toEqual([]);
    expect(repair(layout(body).replaceAll("\n", "\r\n"), parseLayout)).toEqual([]);
  });

  it.each([
    ["keyword", 'whn "Save" is pressed\n  run save'],
    ["closing quote before an interaction", 'when "Save is pressed\n  run save'],
    ["element of an interaction", 'when Buton "Save" is pressed\n  run save'],
    ["action reference", 'when "Save" is pressed\n  run sav'],
    ["label of an interaction", 'when "Svae" is pressed\n  run save'],
    ["name case", "resource products"],
    ["label of a field", 'form F @save\n  field a\n    label "Emial"'],
    ["target", 'when "Save" is pressed\n  open "Detials"'],
  ])("in a spec: %s", (_name, body) => {
    expect(parsePairedSpec(spec(body)).diagnostics).not.toEqual([]);
    const remaining = repair(spec(body), parsePairedSpec);
    expect(remaining.filter(({ severity }) => severity !== "warning")).toEqual([]);
  });

  it.each([
    ["a similar step word", 'opne "Menu"', 'open "Menu"'],
    ["a similar step word with a dropped letter", 'oen "Menu"', 'open "Menu"'],
    ["a description", "copy the code", "do copy the code"],
    ["another word", "zebra crossing", "do zebra crossing"],
    ["a line that starts with a quoted text", '"Saved" appears', 'do "Saved" appears'],
    ["a step word that would need quotes", "opne the menu", "do opne the menu"],
    ["a word like invalidate", "validate the code", "do validate the code"],
    ["a word like update", "updates the list", "do updates the list"],
  ])("turns %s into a valid step under when and success", (_name, line, expected) => {
    const bodies = [
      (step: string) => `when "Save" is pressed\n  ${step}`,
      (step: string) => `when "Save" is pressed\n  run save\n\naction load\n  success\n    ${step}`,
    ];
    for (const body of bodies) {
      const source = spec(body(line));
      const fix = parseViewSpec(source).diagnostics.find((item) => item.fix)?.fix;
      expect(fix && applyFix(source, fix)).toBe(spec(body(expected)));
      expect(withoutUnused(parseViewSpec(spec(body(expected))))).toEqual([]);
    }
  });

  it.each([
    ['open"Menu"', 'open "Menu"'],
    ['do"Rows"', 'do "Rows"'],
  ])("adds the missing space to %s under when and success", (line, expected) => {
    const bodies = [
      (step: string) => `when "Save" is pressed\n  ${step}`,
      (step: string) => `when "Save" is pressed\n  run save\n\naction load\n  success\n    ${step}`,
    ];
    for (const body of bodies) {
      const source = spec(body(line));
      const diagnostics = withoutUnused(parseViewSpec(source));
      expect(diagnostics).toMatchObject([
        { code: "vsp.step.unknown", message: expect.stringMatching(/space/i) },
      ]);
      const fix = diagnostics[0]?.fix;
      expect(fix && applyFix(source, fix)).toBe(spec(body(expected)));
      expect(withoutUnused(parseViewSpec(spec(body(expected))))).toEqual([]);
    }
  });

  it.each([
    ["vsp.when.name", "when isDrivng becomes true", "when isDriving becomes true"],
    ["vsp.when.name", "when Trip becomes empty", "when Trips becomes empty"],
    ["vsp.when.syntax", "when the screen open", "when the screen opens"],
    ["vsp.when.syntax", "when isDriving is true", "when isDriving becomes true"],
    ["vsp.when.syntax", "when Trips is not empty", "when Trips becomes not empty"],
    ["vsp.when.syntax", "when isDriving become true", "when isDriving becomes true"],
    ["vsp.when.syntax", "when Trips  becomes empty", "when Trips becomes empty"],
    ["vsp.when.syntax", "when Trips is  empty", "when Trips becomes empty"],
    ["vsp.when.syntax", "when the  screen opens", "when the screen opens"],
  ])("reports %s for %s and writes %s", (code, line, expected) => {
    const body = (when: string) =>
      `state\n  isDriving: boolean\n\nresource Trips\n\n${when}\n  run save`;
    const source = spec(body(line));
    const diagnostics = withoutUnused(parseViewSpec(source));
    expect(diagnostics.map((item) => item.code)).toEqual([code]);
    const fix = diagnostics[0]?.fix;
    expect(fix && applyFix(source, fix)).toBe(spec(body(expected)));
    expect(withoutUnused(parseViewSpec(spec(body(expected))))).toEqual([]);
  });

  it.each([
    ["vsp.disable.name", "when allAnswred is false", "when allAnswered is false"],
    ["vsp.disable.syntax", "when allAnswered is flase", "when allAnswered is false"],
    ["vsp.disable.syntax", "when allAnswered becomes false", "when allAnswered is false"],
    ["vsp.disable.syntax", "when allAnswered is nonempty", "when allAnswered is not empty"],
  ])("reports %s for disable %s and writes %s", (code, condition, expected) => {
    const body = (when: string) => `state\n  allAnswered: boolean\n\ndisable "Save" ${when}`;
    const source = spec(body(condition));
    const diagnostics = withoutUnused(parseViewSpec(source));
    expect(diagnostics.map((item) => item.code)).toEqual([code]);
    const fix = diagnostics[0]?.fix;
    expect(fix && applyFix(source, fix)).toBe(spec(body(expected)));
    expect(withoutUnused(parseViewSpec(spec(body(expected))))).toEqual([]);
  });

  it("renames a misspelled element before a list of labels", () => {
    const body = (element: string) => `when ${element} "A", "B", or "C" is pressed\n  run save`;
    const source = spec(body("Buton"));
    const [diagnostic] = withoutUnused(parseViewSpec(source));
    expect(diagnostic?.message).toContain("cannot name Buton");
    expect(diagnostic?.fix && applyFix(source, diagnostic.fix)).toBe(spec(body("Button")));
  });

  it("turns a word like run under success into do, where run cannot be written", () => {
    const body = (step: string) => `action load\n  success\n    ${step}`;
    const source = spec(body("rnu save"));
    const fix = parseViewSpec(source).diagnostics.find((item) => item.fix)?.fix;
    expect(fix && applyFix(source, fix)).toBe(spec(body("do rnu save")));
    expect(withoutUnused(parseViewSpec(spec(body("do rnu save"))))).toEqual([]);
  });

  it.each([
    ["an account name", '  Text "Follow @shadcn', '  Text "Follow @shadcn"'],
    ["an equation", '  Text "Total a=b', '  Text "Total a=b"'],
    ["an attribute of another element", '  Text "Set gap=md', '  Text "Set gap=md"'],
  ])("keeps %s in the text it closes", (_name, body, expected) => {
    const [diagnostic] = parseLayout(layout(body)).diagnostics;
    expect(diagnostic?.fix && applyFix(layout(body), diagnostic.fix)).toBe(layout(expected));
  });

  it.each([
    ["  Divider labl=hidden", "  Divider label=hidden"],
    ["  Button Save labl=hidden", '  Button "Save" labl=hidden'],
    ["  Text https://x.com/?q=1", '  Text "https://x.com/?q=1"'],
  ])("separates text and attributes in %s", (body, expected) => {
    const [diagnostic] = parseLayout(layout(body)).diagnostics;
    expect(diagnostic?.fix && applyFix(layout(body), diagnostic.fix)).toBe(layout(expected));
  });

  it("suggests an attribute name when the direction is missing", () => {
    const { diagnostics } = parseLayout(layout("  Stack gpa=md"));
    expect(diagnostics.map(({ code, fix }) => [code, fix?.text])).toEqual([
      ["vl.stack.direction", undefined],
      ["vl.attribute.unknown", "gap"],
    ]);
  });

  it.each(["text", "select"])("removes the whole line of the field type %s", (type) => {
    const before = 'form F @save\n  field a\n    label "Email"';
    for (const newline of ["\n", "\r\n"]) {
      const source = spec(`${before}\n    type ${type}`).replaceAll("\n", newline);
      const fix = parseViewSpec(source).diagnostics.find((item) => item.fix)?.fix;
      expect(fix && applyFix(source, fix)).toBe(spec(before).replaceAll("\n", newline));
    }
  });

  it("removes the whole line of a type on a field that is not an Input", () => {
    const checkbox = parseViewLayout(layout('  Checkbox "Agree"'));
    const before = 'form F @save\n  field a\n    label "Agree"';
    for (const newline of ["\n", "\r\n"]) {
      const source = spec(`${before}\n    type password`).replaceAll("\n", newline);
      const fix = pairProblems(parseViewSpec(source), checkbox).find((item) => item.fix)?.fix;
      expect(fix && applyFix(source, fix)).toBe(spec(before).replaceAll("\n", newline));
    }
  });

  it.each([
    ["a name", '"Login"'],
    ["a name with a double quote", '"Say \\"hi\\""'],
  ])("renames the screen of a spec to %s of its layout", (_name, screen) => {
    const login = parseViewLayout(`screen ${screen}\n\nView\n`);
    const source = 'screen "Sign in"\n';
    const fix = pairProblems(parseViewSpec(source), login).find((item) => item.fix)?.fix;
    const fixed = fix && applyFix(source, fix);
    expect(fixed).toBe(source.replace('"Sign in"', () => screen));
    expect(pairProblems(parseViewSpec(fixed ?? ""), login)).toEqual([]);
  });

  it.each(['uses "./test.vl"', 'uses "/etc/test.vl"', 'uses "./test.vl'])(
    "removes the line %s and leaves a clean document",
    (line) => {
      const clean =
        'screen "Test"\n\nresource Items\n\nwhen the screen opens\n  invalidate Items\n';
      for (const newline of ["\n", "\r\n"]) {
        const source = clean.replace("resource", `${line}\nresource`).replaceAll("\n", newline);
        const [diagnostic] = parseViewSpec(source).diagnostics;
        const fixed = diagnostic?.fix && applyFix(source, diagnostic.fix);
        expect(fixed).toBe(clean.replaceAll("\n", newline));
        expect(parseViewSpec(fixed ?? "").diagnostics).toEqual([]);
      }
    },
  );

  it("keeps an account name in a label it closes", () => {
    const body = 'form F @save\n  field a\n    label "Email @work';
    const fix = parseViewSpec(spec(body)).diagnostics.find((item) => item.fix)?.fix;
    expect(fix && applyFix(spec(body), fix)).toBe(spec(body.replace("@work", '@work"')));
  });

  it("does not report a byte order mark", () => {
    expect(parseLayout(`\ufeff${layout('  Text "A"')}`).diagnostics).toEqual([]);
  });

  it("in a document that starts with a byte order mark", () => {
    expect(repair(`\ufeff${layout('  Text "A"').replace("screen", "scren")}`, parseLayout)).toEqual(
      [],
    );
  });
});

describe("no fix is offered", () => {
  function fixes(source: string, parse: (source: string) => ParseResult): unknown[] {
    const { diagnostics } = parse(source);
    expect(diagnostics).not.toEqual([]);
    return diagnostics.filter((diagnostic) => diagnostic.fix !== undefined);
  }

  it.each([
    ["for text that ends with a backslash", '  Text "Save \\'],
    ["for unquoted text that ends with a backslash", "  Text C:\\"],
    ["for a quote without text", '  Button "'],
    ["for an unknown attribute in place of the text", "  Button onClick=login"],
    ["for an event name in place of the text", "  Button @click=login"],
    ["for a name that is only similar to an element allowed elsewhere", '  Tag "New"'],
    ["for a short word that is two letters away", '  Label "Email"'],
  ])("%s", (_name, body) => {
    expect(fixes(layout(body), parseLayout)).toEqual([]);
  });

  it.each(['  Button Save"', '  Button "Save""', '  Input Email" placeholder="you"'])(
    "for the quotes of %s, which another one would not match",
    (body) => {
      expect(fixes(layout(body), parseLayout)).toEqual([]);
    },
  );

  it.each([
    ["저장", "삭제"],
    ["OK", "No"],
  ])("between the short labels %s and %s", (written, existing) => {
    const other = parseViewLayout(layout(`  Button "${existing}"`));
    const [diagnostic] = pairProblems(
      parseViewSpec(spec(`when "${written}" is pressed\n  run save`)),
      other,
    );
    expect(diagnostic?.code).toBe("vsp.when.unmatchedLabel");
    expect(diagnostic?.fix).toBeUndefined();
  });

  it("for a condition that a value cannot become, and lists the ones it can", () => {
    const diagnostics = withoutUnused(
      parseViewSpec(
        spec("state\n  isDriving: boolean\n\nwhen isDriving becomes ready\n  run save"),
      ),
    );
    expect(diagnostics.map(({ code, fix }) => [code, fix])).toEqual([
      ["vsp.when.syntax", undefined],
    ]);
    for (const condition of conditions) {
      expect(diagnostics[0]?.message).toContain(condition);
    }
  });

  it.each(["when is_driving becomes true", "when trip-list becomes empty"])(
    "for %s, whose name is not valid",
    (line) => {
      const diagnostics = withoutUnused(parseViewSpec(spec(`${line}\n  run save`)));
      expect(diagnostics.map(({ code, fix }) => [code, fix])).toEqual([
        ["vsp.when.syntax", undefined],
      ]);
    },
  );

  it("for an element without its label, and lists what can be written without one", () => {
    const diagnostics = withoutUnused(parseViewSpec(spec("when Button is pressed\n  run save")));
    expect(diagnostics.map(({ code, fix }) => [code, fix])).toEqual([
      ["vsp.when.syntax", undefined],
    ]);
    for (const subject of ["the screen opens", "the screen closes"]) {
      expect(diagnostics[0]?.message).toContain(subject);
    }
  });

  it.each(['when done becomes "true"', 'when the screen opens "A"'])(
    "for %s, whose message says how to write it",
    (line) => {
      const diagnostics = withoutUnused(
        parseViewSpec(spec(`state\n  done: boolean\n\n${line}\n  run save`)),
      );
      expect(diagnostics.map(({ code, fix }) => [code, fix])).toEqual([
        ["vsp.when.syntax", undefined],
      ]);
      expect(diagnostics[0]?.message).not.toContain("cannot name");
      expect(diagnostics[0]?.message).toContain("becomes");
    },
  );

  it.each(['"A"', '"A", "B", or "C"'])("for Panel before %s, and says so", (labels) => {
    const diagnostics = withoutUnused(
      parseViewSpec(spec(`when Panel ${labels} is pressed\n  run save`)),
    );
    expect(diagnostics.map(({ code, fix }) => [code, fix])).toEqual([
      ["vsp.when.syntax", undefined],
    ]);
    expect(diagnostics[0]?.message).toContain("cannot name Panel");
  });

  it("with a name that is not valid itself", () => {
    const diagnostics = withoutUnused(
      parseViewSpec('screen "Test"\n\nwhen "Save" is pressed\n  run save\n\naction Save\n'),
    );
    expect(diagnostics.map(({ code, fix }) => [code, fix?.text])).toEqual([
      ["vsp.action.name", "save"],
      ["vsp.run.action", undefined],
    ]);
  });
});

it("compares long texts without slowing down", () => {
  const long = "a".repeat(20_000);
  const other = parseViewLayout(layout(`  Button "${long}b"`));
  const started = performance.now();
  pairProblems(parseViewSpec(spec(`when "c${long}" is pressed\n  run save`)), other);
  expect(performance.now() - started).toBeLessThan(1000);
});
