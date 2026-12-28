import { describe, expect, it } from "vitest";
import { parseViewLayout, parseViewSpec, validatePair } from "./index.js";

const layout = parseViewLayout(`screen "Profile"

View
  Text "Profile"
  Button "Edit"
  Switch "Public profile"
  Section "Details"
    Text "Joined 2021"
  Overlay "Edit profile" placement=center
    Input "Name"
`);

function parse(body: string) {
  return parseViewSpec(`screen "Profile"\n\nuses "./profile.vl"\n\n${body}`);
}

function diagnoseAll(body: string) {
  return validatePair(parse(body), layout);
}

function diagnose(body: string) {
  return diagnoseAll(body).filter((diagnostic) => diagnostic.severity !== "warning");
}

describe("pairing a spec with its layout", () => {
  it("accepts names that exist in the layout", () => {
    expect(
      diagnose(`form ProfileForm @save
  field name
    label "Name"
  field isPublic
    label "Public profile"

state
  joined: text

show joined in "Joined 2021"

when "Edit" is pressed
  open "Edit profile"
  toggle "Details"

action save
  success
    close "Edit profile"
`),
    ).toEqual([]);
  });

  it("accepts when lines that name no element", () => {
    const body = `state
  isDriving: boolean

resource Trips

when the screen opens
  invalidate Trips

when isDriving becomes true
  close "Edit profile"
`;
    expect(parse(body).diagnostics.filter(({ severity }) => severity !== "warning")).toEqual([]);
    expect(diagnose(body)).toEqual([]);
  });

  it("points to a field label without a control and suggests the closest one", () => {
    expect(diagnose('form F @save\n  field name\n    label "Nmae"\n\naction save\n')).toMatchObject(
      [
        {
          code: "vsp.field.unmatchedLabel",
          line: 7,
          column: 11,
          length: 6,
          fix: { column: 11, length: 6, text: '"Name"' },
        },
      ],
    );
  });

  it("does not accept plain text as the control of a field", () => {
    expect(
      diagnose('form F @save\n  field a\n    label "Profile"\n\naction save\n').map(
        (diagnostic) => diagnostic.code,
      ),
    ).toEqual(["vsp.field.unmatchedLabel"]);
  });

  it("reports every label whose element does not exist", () => {
    expect(diagnose('when "Edit" or "Delete" is pressed\n  do remove it\n')).toMatchObject([
      { code: "vsp.when.unmatchedLabel", line: 5, column: 16 },
    ]);
  });

  it("matches only the named element when a line names one", () => {
    expect(diagnose('when Section "Details" is pressed\n  do show it\n')).toEqual([]);
    expect(diagnose('when Link "Details" is pressed\n  do show it\n')).toMatchObject([
      { code: "vsp.when.unmatchedLabel", line: 5, column: 11 },
    ]);
  });

  it("does not repeat an error for an element that cannot be named", () => {
    expect(diagnose('when Card "Edit" is pressed\n  do show it\n')).toEqual([]);
  });

  it.each(["close", "toggle"])("does not let %s name a tab", (keyword) => {
    const tabs = parseViewLayout('screen "T"\n\nView\n  Tabs\n    Tab "One"\n');
    const spec = (outcome: string) =>
      parseViewSpec(`screen "T"\n\nuses "./t.vl"\n\naction a\n  success\n    ${outcome} "One"\n`);
    expect(validatePair(spec("open"), tabs)).toEqual([]);
    expect(validatePair(spec(keyword), tabs)).toMatchObject([{ code: "vsp.target.unmatched" }]);
  });

  it("reports an open target that is not an overlay, section, or tab", () => {
    expect(diagnose('action edit\n  success\n    open "Edit"\n')).toMatchObject([
      { code: "vsp.target.unmatched", line: 7, column: 10 },
    ]);
  });

  it("lets disable name a button, a link, an input control, an option, or a tab", () => {
    const named = parseViewLayout(
      'screen "Profile"\n\nView\n  Button "Submit"\n  Text "Submit"\n  Link "Help"\n  Input "Name"\n  Select "Color"\n    Option "Red"\n  Tabs\n    Tab "One"\n',
    );
    const lines = ["Submit", "Help", "Name", "Red", "One"]
      .map((label) => `disable "${label}" when done is false`)
      .join("\n");
    const spec = parse(`state\n  done: boolean\n\n${lines}\n`);
    expect(validatePair(spec, named).filter(({ severity }) => severity !== "warning")).toEqual([]);
  });

  it.each([
    ["a text that no element has", "Sumbit", { fix: { column: 9, length: 8, text: '"Submit"' } }],
    ["a text that only a Text has", "Answers", {}],
  ])("reports disable of %s", (_name, label, expected) => {
    const quiz = parseViewLayout('screen "Profile"\n\nView\n  Button "Submit"\n  Text "Answers"\n');
    const spec = parse(`state\n  done: boolean\n\ndisable "${label}" when done is false\n`);
    const errors = validatePair(spec, quiz).filter(({ severity }) => severity !== "warning");
    expect(errors).toMatchObject([
      { code: "vsp.disable.unmatchedText", line: 8, column: 9, ...expected },
    ]);
  });

  it("reports only the syntax of a wrong disable line, whatever its text", () => {
    const spec = parse('state\n  done: boolean\n\ndisable "Nope" when done is ready\n');
    const errors = validatePair(spec, layout).filter(({ severity }) => severity !== "warning");
    expect(errors).toEqual([]);
  });

  it("still warns about a button that only a disable line mentions", () => {
    const body = 'state\n  done: boolean\n\ndisable "Edit" when done is false\n';
    expect(diagnoseAll(body)).toMatchObject([
      { code: "vsp.button.unused", message: expect.stringContaining('"Edit"') },
    ]);
  });

  it("warns about buttons and links that no line mentions", () => {
    expect(diagnoseAll('when "Public profile" changes\n  do save it\n')).toMatchObject([
      {
        code: "vsp.button.unused",
        severity: "warning",
        line: 3,
        message: expect.stringContaining('"Edit"'),
      },
    ]);
    expect(diagnoseAll('when "Edit" is pressed\n  open "Edit profile"\n')).toEqual([]);
  });

  it("does not warn about the button that submits a form", () => {
    const form = parseViewLayout(
      'screen "F"\n\nView\n  Form\n    Input "Name"\n    Button "Cancel"\n    Button "Save"\n',
    );
    const spec = parseViewSpec(
      'screen "F"\n\nuses "./f.vl"\n\nform F @save\n  field name\n    label "Name"\n\naction save\n',
    );
    const [warning, ...rest] = validatePair(spec, form);
    expect(rest).toEqual([]);
    expect(warning?.message).toContain('"Cancel"');
    expect(warning?.message).not.toContain('"Save"');
  });

  it("counts only the button of the described form as its submit", () => {
    const forms = parseViewLayout(
      'screen "F"\n\nView\n  Form\n    Input "Name"\n    Button "Send" label=hidden\n  Form\n    Input "Code"\n    Button "Apply"\n',
    );
    const spec = parseViewSpec(
      'screen "F"\n\nuses "./f.vl"\n\nform F @login\n  field name\n    label "Name"\n\naction login\n',
    );
    expect(validatePair(spec, forms).map(({ message }) => message)).toEqual([
      'Nothing says what these buttons and links do: "Apply".',
    ]);
  });

  it.each([
    ["when", 'when "Rows" is pressed\n  do mark the row in "Row"\n', 6, 22],
    ["success", 'action mark\n  success\n    do mark the row in "Row"\n', 7, 24],
    [
      "when, after a text that exists,",
      'when "Rows" is pressed\n  do move "Rows" to "Row"\n',
      6,
      21,
    ],
  ])(
    "reports an error for a quoted name in a do line under %s that the layout does not have",
    (_, body, line, column) => {
      const rows = parseViewLayout('screen "T"\n\nView\n  Text "Rows"\n');
      const spec = parseViewSpec(`screen "T"\n\nuses "./t.vl"\n\n${body}`);
      const diagnostics = validatePair(spec, rows);
      expect(diagnostics).toMatchObject([
        { code: "vsp.step.unmatchedText", line, column, fix: { text: '"Rows"' } },
      ]);
      expect(diagnostics[0]?.severity).toBeUndefined();
    },
  );

  it("lets a do line quote the title of an Overlay", () => {
    const dialog = parseViewLayout('screen "T"\n\nView\n  Overlay "Confirm"\n');
    const spec = parseViewSpec(
      'screen "T"\n\nuses "./t.vl"\n\nwhen "Confirm" changes\n  do reread "Confirm"\n',
    );
    expect(
      validatePair(spec, dialog).filter(({ code }) => code === "vsp.step.unmatchedText"),
    ).toEqual([]);
  });

  it("matches show lines with texts, and repeated items with a Table or a List", () => {
    const list = parseViewLayout(
      'screen "L"\n\nView\n  List "Items" label=hidden\n    Text "Mug"\n  Text "None"\n',
    );
    const check = (line: string) =>
      validatePair(
        parseViewSpec(`screen "L"\n\nuses "./l.vl"\n\nresource Items\n\n${line}\n`),
        list,
      ).map((diagnostic) => diagnostic.code);
    expect(check('show each item in Items like the samples in "Items"')).toEqual([]);
    expect(check('show each item in Items like the samples in "Mug"')).toEqual([
      "vsp.show.unmatchedText",
    ]);
    expect(check('show "None" when Items is empty')).toEqual([]);
    expect(check('show "Nothing" when Items is empty')).toEqual(["vsp.show.unmatchedText"]);
  });

  it("points to the region of a show line that the layout does not have", () => {
    expect(diagnose('show "Edit" when "Details" is not at the end\n')).toEqual([]);
    expect(diagnose('show "Edit" when "Detials" is at the end\n')).toMatchObject([
      { code: "vsp.show.unmatchedText", column: 18, fix: { text: '"Details"' } },
    ]);
  });

  function diagnoseType(elements: string, type: string, label = "Agree") {
    const controls = parseViewLayout(`screen "T"\n\nView\n${elements}\n`);
    const spec = parseViewSpec(
      `screen "T"\n\nuses "./t.vl"\n\nform F @save\n  field a\n    label "${label}"\n    type ${type}\n\naction save\n`,
    );
    return validatePair(spec, controls);
  }

  it.each(["TextArea", "Select", "Radio", "Checkbox", "Switch", "Slider", "Calendar"])(
    "does not let a field of a %s say its type",
    (element) => {
      const diagnostics = diagnoseType(`  ${element} "Agree"`, "password");
      expect(diagnostics).toMatchObject([
        {
          code: "vsp.field.typeElement",
          line: 8,
          column: 10,
          length: 8,
          message: expect.stringContaining(`${element} in ./t.vl`),
          fix: { title: "Remove this line", text: "", removesLine: true },
        },
      ]);
      expect(diagnostics[0]?.message).toMatch(/remove this line/i);
      expect(diagnostics[0]?.severity).toBeUndefined();
    },
  );

  it.each(["number", "date", "datetime", "file"])(
    "does not let a field of a Checkbox say type %s",
    (type) => {
      expect(diagnoseType('  Checkbox "Agree"', type)).toMatchObject([
        { code: "vsp.field.typeElement" },
      ]);
    },
  );

  it("lets a field say its type when an Input has its label, next to another control", () => {
    expect(diagnoseType('  Checkbox "Agree"\n  Input "Agree"', "password")).toEqual([]);
  });

  it("names every control that has the label of a typed field", () => {
    const [diagnostic] = diagnoseType('  Checkbox "Agree"\n  Switch "Agree"', "password");
    expect(diagnostic?.message).toContain("Checkbox");
    expect(diagnostic?.message).toContain("Switch");
  });

  it.each([
    [
      "a type line outside a field",
      'type password\n\nform F @save\n  field a\n    label "Public profile"',
    ],
    [
      "a misspelled line in a field",
      'form F @save\n  field a\n    label "Public profile"\n    typ password',
    ],
  ])("adds no error of its own to %s", (_name, body) => {
    expect(diagnose(`${body}\n\naction save\n`)).toEqual([]);
  });

  it("does not add an error to an earlier type value", () => {
    expect(diagnoseType('  Checkbox "Agree"', "checkbox")).toEqual([]);
  });

  it("does not report the type of a field whose label is empty", () => {
    expect(diagnoseType('  Checkbox ""', "password", "")).toEqual([]);
  });

  it("reports only the label when a typed field matches no control", () => {
    expect(diagnoseType('  Checkbox "Agree"', "password", "Missing")).toMatchObject([
      { code: "vsp.field.unmatchedLabel" },
    ]);
  });

  function diagnoseScreens(layoutScreen: string, specScreen: string) {
    return validatePair(
      parseViewSpec(`${specScreen}\n\nuses "./t.vl"\n`),
      parseViewLayout(`${layoutScreen}\n\nView\n  Text "Hello"\n`),
    );
  }

  it("reports a screen name that differs from the layout and suggests its name", () => {
    const diagnostics = diagnoseScreens('screen "Login"', 'screen "Sign in"');
    expect(diagnostics).toMatchObject([
      {
        code: "vsp.screen.mismatch",
        line: 1,
        column: 8,
        length: 9,
        message: expect.stringContaining('"Login" in ./t.vl'),
        fix: { title: 'Change to "Login"', line: 1, column: 8, length: 9, text: '"Login"' },
      },
    ]);
    expect(diagnostics[0]?.message).toMatch(/screen/i);
    expect(diagnostics[0]?.severity).toBeUndefined();
  });

  it.each([
    ["the layout has no screen line", "", 'screen "Sign in"'],
    ["the layout name is not quoted", "screen Login", 'screen "Sign in"'],
    ["the layout name is empty", 'screen ""', 'screen "Sign in"'],
    ["the spec has no screen line", 'screen "Login"', ""],
    ["the spec name is not quoted", 'screen "Login"', "screen SignIn"],
  ])("does not compare screen names when %s", (_, layoutScreen, specScreen) => {
    expect(diagnoseScreens(layoutScreen, specScreen)).toEqual([]);
  });

  it("reports only uses when the layout of a differently named spec is missing", () => {
    const spec = parseViewSpec('screen "Sign in"\n\nuses "./missing.vl"\n');
    expect(validatePair(spec, undefined).map(({ code }) => code)).toEqual(["vsp.uses.missing"]);
  });
});
