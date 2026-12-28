import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { formatViewLayout, formatViewSpec, parseViewLayout, parseViewSpec } from "./index.js";

const root = resolve(fileURLToPath(new URL("../../../", import.meta.url)));

function fixture(path: string): string {
  return readFileSync(resolve(root, path), "utf8");
}

describe("ViewLayout parsing and formatting", () => {
  it("parses the login layout example", () => {
    const result = parseViewLayout(fixture("examples/login/login.vl"));

    expect(result.diagnostics).toEqual([]);
    expect(result.screen).toBe("Login");
  });

  it("reports unquoted visible text", () => {
    const result = parseViewLayout('screen "Bad"\n\nView\n  Input Email\n');

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain("string.quoted");
  });

  it("formats layout indentation deterministically", () => {
    expect(formatViewLayout('screen "Login"\nView\n  Text "Welcome"\n')).toBe(
      'screen "Login"\n\nView\n  Text "Welcome"\n',
    );
  });
});

describe("formatting documents with indentation errors", () => {
  it.each(['screen "A"\n\nView\n\tText "B"\n', 'screen "A"\n\nView\n Text "B"\n'])(
    "leaves %j unchanged instead of guessing the nesting",
    (source) => {
      expect(formatViewLayout(source)).toBe(source);
    },
  );
});

describe("ViewSpec parsing and formatting", () => {
  it("parses the signup spec example", () => {
    const result = parseViewSpec(fixture("examples/signup/signup.vsp"));

    expect(result.diagnostics).toEqual([]);
    expect(result.screen).toBe("Sign Up");
  });

  it("reports unsupported validation rules", () => {
    const result = parseViewSpec(`screen "Bad"

form BadForm @submit
  field confirmPassword
    label "Confirm Password"
    type password
    validation
      sameAs password

action submit
`);

    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "vsp.validation.rule",
    );
  });

  it("keeps show lines together and separates everything else", () => {
    const source =
      'screen "S"\nresource Items\n\nshow "None" when Items is empty\n\nshow each item in Items like the samples in "Items"\nwhen "Add" is pressed\n  open "New"\n';
    const formatted = formatViewSpec(source);
    expect(formatted).toContain(
      'resource Items\n\nshow "None" when Items is empty\nshow each item in Items like the samples in "Items"\n\nwhen "Add"',
    );
    expect(formatViewSpec(formatted)).toBe(formatted);
  });

  it.each([
    [
      'screen "A"\nuses "./a.vl"\nresource Items\n',
      'screen "A"\n\nuses "./a.vl"\n\nresource Items\n',
    ],
    [
      'screen "A"\nresource Items\nuses "./a.vl"\n',
      'screen "A"\n\nresource Items\n\nuses "./a.vl"\n',
    ],
  ])("keeps a uses line of %j where it is", (source, expected) => {
    expect(formatViewSpec(source)).toBe(expected);
  });

  it("formats spec indentation deterministically", () => {
    expect(formatViewSpec('screen "Login"\naction login\n  input\n    email\n')).toBe(
      'screen "Login"\n\naction login\n  input\n    email\n',
    );
  });
});
