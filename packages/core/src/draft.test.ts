import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  draftViewSpec,
  formatViewLayout,
  formatViewSpec,
  layoutTemplates,
  parseViewLayout,
  parseViewSpec,
  toScreenName,
  validatePair,
} from "./index.js";

const examples = fileURLToPath(new URL("../../../examples/", import.meta.url));
const layouts = readdirSync(examples, { recursive: true, encoding: "utf8" }).filter((file) =>
  file.endsWith(".vl"),
);

function draft(body: string): string {
  return draftViewSpec(parseViewLayout(`screen "Sign in"\n\nView\n${body}\n`));
}

/** Lists what is wrong with a draft, on its own and with its layout. */
function check(source: string): unknown[] {
  const layout = parseViewLayout(source);
  const text = draftViewSpec(layout);
  const spec = parseViewSpec(text);
  expect(formatViewSpec(text)).toBe(text);
  const pairProblems = validatePair(spec, "screen.vsp", [
    { fileName: "screen.vl", result: layout },
  ]);
  return [...layout.diagnostics, ...spec.diagnostics, ...pairProblems];
}

describe("draftViewSpec", () => {
  it("connects a form, its fields, and the other buttons and links", () => {
    expect(
      draft(`  Form
    Input "Work email"
    Input "Password"
    Checkbox "Keep me signed in"
    Stack row
      Button "Cancel"
      Button "Sign in"
  Link "Create account"`),
    ).toBe(`screen "Sign in"

form SignInForm @signIn
  field workEmail
    label "Work email"
    validation
      email
  field password
    label "Password"
    type password
  field keepMeSignedIn
    label "Keep me signed in"

when "Cancel" is pressed
  do describe what happens

when "Create account" is pressed
  transition "Create account"

action signIn
  input
    workEmail
    password
    keepMeSignedIn
`);
  });

  it.each([
    ['Input "Name"', ""],
    ['Input "Work email"', "validation\n      email"],
    ['Input "이메일"', "validation\n      email"],
    ['Input "Email code" slots=6', ""],
    ['Input "New password"', "type password"],
    ['Input "Email password"', "type password"],
    ['TextArea "Message"', ""],
    ['Select "Country"', ""],
    ['Select "Email frequency"', ""],
    ['Radio "Plan"', ""],
    ['Checkbox "Terms"', ""],
    ['Checkbox "Show password"', ""],
    ['Switch "Alerts"', ""],
    ['Slider "Volume"', ""],
    ['Calendar "Start"', ""],
  ])("writes under the label of %s only what the element does not say", (control, lines) => {
    const text = draft(`  Form\n    ${control}\n    Button "Save"`);
    expect(text.match(/^ {4}label .*((?:\n {4,}.*)*)/m)?.[1]?.trim()).toBe(lines);
  });

  it("submits with the first button that does not do something else", () => {
    const others = ["Cancel", "취소", "Reset", "Show password"];
    const buttons = others.map((label) => `    Button "${label}"\n`).join("");
    const text = draft(
      `  Form\n    Input "Name"\n    Button "Generate" label=hidden\n${buttons}    Button "Save"\n    Button "Save and close"`,
    );
    expect(text).toContain("form SignInForm @save\n");
    expect(text.match(/^when .*$/gm)).toHaveLength(6);
    expect(draft('  Form\n    Input "Name"\n    Button "Cancel"')).toContain("@submit\n");
  });

  it("gives a form inside a form its own fields and action", () => {
    const text = draft(
      '  Form\n    Input "Name"\n    Form\n      Input "Coupon"\n      Button "Apply"\n    Button "Order"',
    );
    expect(text).toContain('form SignInForm @order\n  field name\n    label "Name"\n\n');
    expect(text).toContain("form SignInForm2 @apply\n  field coupon\n");
    expect(text).not.toContain("when");
  });

  it("numbers names when a label has no Latin letters", () => {
    const text = draft('  Form\n    Input "이름"\n    Input "비밀번호"\n    Button "저장"');
    expect(text).toContain('field field1\n    label "이름"\n  field field2\n');
    expect(text).toContain('field field2\n    label "비밀번호"\n    type password');
    expect(text).toContain("form SignInForm @action1");
  });

  it("numbers names that would repeat", () => {
    const form = (button: string) => `  Form\n    Input "Name"\n    Button "${button}"\n`;
    const text = draft(["Save", "Save!", "2 more"].map(form).join(""));
    expect(text.match(/^action \w+$/gm)).toEqual(["action save", "action save2", "action more"]);
  });

  const overlay = (title: string, element: string) => `  Overlay "${title}"\n    ${element}`;
  const whens = (text: string) => (text.match(/^when .*$/gm) ?? []).toSorted();

  it("writes a when line with in for each Overlay that has the text", () => {
    const body = [
      overlay("Delete order", 'Button "Cancel"'),
      overlay("Edit order", 'Link "Cancel"'),
    ].join("\n");
    const text = draft(body);
    expect(whens(text)).toEqual([
      'when "Cancel" in "Delete order" is pressed',
      'when "Cancel" in "Edit order" is pressed',
    ]);
    expect(text).toContain('in "Delete order" is pressed\n  do describe what happens\n');
    expect(text).toContain('in "Edit order" is pressed\n  transition "Cancel"\n');
    expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
  });

  it("adds a plain line when the text of two Overlays is also outside them", () => {
    const body = [
      '  Button "Cancel"',
      overlay("Delete order", 'Button "Cancel"'),
      overlay("Edit order", 'Button "Cancel"'),
    ].join("\n");
    expect(whens(draft(body))).toEqual([
      'when "Cancel" in "Delete order" is pressed',
      'when "Cancel" in "Edit order" is pressed',
      'when "Cancel" is pressed',
    ]);
    expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
  });

  it("names each element on the plain lines when two other Overlays have the text on another element", () => {
    const body = [
      '  Button "Remember"',
      '  Link "Remember"',
      overlay("Sign up", 'Button "Remember"'),
      overlay("Settings", 'Checkbox "Remember"'),
      overlay("Privacy", 'Checkbox "Remember"'),
    ].join("\n");
    expect(whens(draft(body))).toEqual([
      'when "Remember" in "Sign up" is pressed',
      'when Button "Remember" is pressed',
      'when Link "Remember" is pressed',
    ]);
    expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
  });

  it.each([
    ["one Overlay", overlay("Delete order", 'Button "Cancel"')],
    [
      "one Overlay and the screen",
      `  Button "Cancel"\n${overlay("Delete order", 'Button "Cancel"')}`,
    ],
  ])("writes one plain line for a text in %s", (_name, body) => {
    expect(whens(draft(body))).toEqual(['when "Cancel" is pressed']);
  });

  const save = overlay("A", 'Button "Save"');
  const saveForm = overlay("B", 'Form\n      Input "Title"\n      Button "Save"');

  it.each([
    ["after", [save, saveForm]],
    ["before", [saveForm, save]],
  ])(
    "writes no line for a submit button in an Overlay %s another with its text",
    (_name, parts) => {
      const body = parts.join("\n");
      expect(whens(draft(body))).toEqual(['when "Save" in "A" is pressed']);
      expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
    },
  );

  it("writes a when line for submit buttons when the screen has their text too", () => {
    const form = (field: string) => `Form\n      Input "${field}"\n      Button "Save"`;
    const body = ['  Button "Save"', overlay("A", form("Title")), overlay("B", form("Name"))].join(
      "\n",
    );
    const lines = whens(draft(body));
    expect(lines.slice(0, 2)).toEqual([
      'when "Save" in "A" is pressed',
      'when "Save" in "B" is pressed',
    ]);
    expect(lines.slice(2)).toEqual([expect.stringMatching(/^when (Button )?"Save" is pressed$/)]);
    expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
  });

  it("keeps the line of a Link that a submit Button with its text follows in an Overlay", () => {
    const form = (field: string) => `Form\n      Input "${field}"\n      Button "Save"`;
    const body = [
      '  Button "Save"',
      overlay("A", `Link "Save"\n    ${form("Title")}`),
      overlay("B", form("Name")),
      overlay("C", form("Note")),
    ].join("\n");
    expect(draft(body)).toContain('when "Save" in "A" is pressed\n  transition "Save"\n');
    expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
  });

  it("writes one plain line for a Button and a Link outside the Overlays that have the text", () => {
    const body = [
      '  Button "Cancel"',
      '  Link "Cancel"',
      overlay("Delete order", 'Button "Cancel"'),
      overlay("Edit order", 'Button "Cancel"'),
    ].join("\n");
    expect(whens(draft(body))).toEqual([
      'when "Cancel" in "Delete order" is pressed',
      'when "Cancel" in "Edit order" is pressed',
      'when "Cancel" is pressed',
    ]);
    expect(check(`screen "Sign in"\n\nView\n${body}\n`)).toEqual([]);
  });

  it.each(layouts)("writes a valid spec for %s", (file) => {
    expect(check(readFileSync(resolve(examples, file), "utf8"))).toEqual([]);
  });
});

describe("toScreenName", () => {
  it.each([
    ["login", "Login"],
    ["product-list_v2", "Product List V2"],
    ["로그인", "로그인"],
    ["-", "Screen"],
  ])("turns %s into %s", (fileName, name) => {
    expect(toScreenName(fileName)).toBe(name);
  });
});

describe("layoutTemplates", () => {
  it.each(layoutTemplates.map((template) => [template.name, template] as const))(
    "%s is valid, formatted, and has a valid draft",
    (_name, template) => {
      const source = template.write('My "new" screen');
      expect(formatViewLayout(source)).toBe(source);
      expect(parseViewLayout(source).screen).toBe('My "new" screen');
      expect(check(source)).toEqual([]);
    },
  );

  it.each([
    [
      "the last button of a field when the form has no other",
      '    TextArea "Message"\n      Button "Add files" pin=bottom-left\n      Button "Send" label=hidden pin=bottom-right',
      "@send",
    ],
    [
      "the button beside a field that has its own",
      '    Input "Card number"\n      Button "Scan" pin=right\n    Button "Pay now"',
      "@payNow",
    ],
  ])("submits a form with %s", (_name, body, action) => {
    const layout = parseViewLayout(`screen "Test"\n\nView\n  Form\n${body}\n`);
    expect(draftViewSpec(layout)).toContain(`Form ${action}\n`);
  });
});
