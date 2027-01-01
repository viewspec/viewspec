import { describe, expect, it } from "vitest";
import {
  findLayouts,
  parseViewLayout,
  parseViewSpec,
  screenFileName,
  validatePair,
  type ParseResult,
} from "./index.js";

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
  return parseViewSpec(`screen "Profile"\n\n${body}`);
}

function pairWith(spec: ParseResult, name: string, paired: ParseResult) {
  return validatePair(spec, `${name}.vsp`, [{ fileName: `${name}.vl`, result: paired }]);
}

function diagnoseAll(body: string) {
  return pairWith(parse(body), "profile", layout);
}

function diagnose(body: string) {
  return diagnoseAll(body).filter((diagnostic) => diagnostic.severity !== "warning");
}

function screenLayout(body: string, screen = 'screen "Orders"') {
  return parseViewLayout(`${screen}\n\nView\n${body}\n`);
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
          line: 5,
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
      { code: "vsp.when.unmatchedLabel", line: 3, column: 16 },
    ]);
  });

  it("matches only the named element when a line names one", () => {
    expect(diagnose('when Section "Details" is pressed\n  do show it\n')).toEqual([]);
    expect(diagnose('when Link "Details" is pressed\n  do show it\n')).toMatchObject([
      { code: "vsp.when.unmatchedLabel", line: 3, column: 11 },
    ]);
  });

  it("does not repeat an error for an element that cannot be named", () => {
    expect(diagnose('when Card "Edit" is pressed\n  do show it\n')).toEqual([]);
  });

  it.each(["close", "toggle"])("does not let %s name a tab", (keyword) => {
    const tabs = parseViewLayout('screen "T"\n\nView\n  Tabs\n    Tab "One"\n');
    const spec = (outcome: string) =>
      parseViewSpec(`screen "T"\n\naction a\n  success\n    ${outcome} "One"\n`);
    expect(pairWith(spec("open"), "t", tabs)).toEqual([]);
    expect(pairWith(spec(keyword), "t", tabs)).toMatchObject([{ code: "vsp.target.unmatched" }]);
  });

  it("reports an open target that is not an overlay, section, or tab", () => {
    expect(diagnose('action edit\n  success\n    open "Edit"\n')).toMatchObject([
      { code: "vsp.target.unmatched", line: 5, column: 10 },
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
    expect(
      pairWith(spec, "profile", named).filter(({ severity }) => severity !== "warning"),
    ).toEqual([]);
  });

  it.each([
    ["a text that no element has", "Sumbit", { fix: { column: 9, length: 8, text: '"Submit"' } }],
    ["a text that only a Text has", "Answers", {}],
  ])("reports disable of %s", (_name, label, expected) => {
    const quiz = parseViewLayout('screen "Profile"\n\nView\n  Button "Submit"\n  Text "Answers"\n');
    const spec = parse(`state\n  done: boolean\n\ndisable "${label}" when done is false\n`);
    const errors = pairWith(spec, "profile", quiz).filter(({ severity }) => severity !== "warning");
    expect(errors).toMatchObject([
      { code: "vsp.disable.unmatchedText", line: 6, column: 9, ...expected },
    ]);
  });

  it("reports only the syntax of a wrong disable line, whatever its text", () => {
    const spec = parse('state\n  done: boolean\n\ndisable "Nope" when done is ready\n');
    const errors = pairWith(spec, "profile", layout).filter(
      ({ severity }) => severity !== "warning",
    );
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
        line: 1,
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
      'screen "F"\n\nform F @save\n  field name\n    label "Name"\n\naction save\n',
    );
    const [warning, ...rest] = pairWith(spec, "f", form);
    expect(rest).toEqual([]);
    expect(warning?.message).toContain('"Cancel"');
    expect(warning?.message).not.toContain('"Save"');
  });

  it("counts only the button of the described form as its submit", () => {
    const forms = parseViewLayout(
      'screen "F"\n\nView\n  Form\n    Input "Name"\n    Button "Send" label=hidden\n  Form\n    Input "Code"\n    Button "Apply"\n',
    );
    const spec = parseViewSpec(
      'screen "F"\n\nform F @login\n  field name\n    label "Name"\n\naction login\n',
    );
    expect(pairWith(spec, "f", forms).map(({ message }) => message)).toEqual([
      'Nothing says what these buttons and links do: "Apply".',
    ]);
  });

  it.each([
    ["when", 'when "Rows" is pressed\n  do mark the row in "Row"\n', 4, 22],
    ["success", 'action mark\n  success\n    do mark the row in "Row"\n', 5, 24],
    [
      "when, after a text that exists,",
      'when "Rows" is pressed\n  do move "Rows" to "Row"\n',
      4,
      21,
    ],
  ])(
    "reports an error for a quoted name in a do line under %s that the layout does not have",
    (_, body, line, column) => {
      const rows = parseViewLayout('screen "T"\n\nView\n  Text "Rows"\n');
      const spec = parseViewSpec(`screen "T"\n\n${body}`);
      const diagnostics = pairWith(spec, "t", rows);
      expect(diagnostics).toMatchObject([
        { code: "vsp.step.unmatchedText", line, column, fix: { text: '"Rows"' } },
      ]);
      expect(diagnostics[0]?.severity).toBeUndefined();
    },
  );

  it("lets a do line quote the title of an Overlay", () => {
    const dialog = parseViewLayout('screen "T"\n\nView\n  Overlay "Confirm"\n');
    const spec = parseViewSpec('screen "T"\n\nwhen "Confirm" changes\n  do reread "Confirm"\n');
    expect(
      pairWith(spec, "t", dialog).filter(({ code }) => code === "vsp.step.unmatchedText"),
    ).toEqual([]);
  });

  it("matches show lines with texts, and repeated items with a Table or a List", () => {
    const list = parseViewLayout(
      'screen "L"\n\nView\n  List "Items" label=hidden\n    Text "Mug"\n  Text "None"\n',
    );
    const check = (line: string) =>
      pairWith(parseViewSpec(`screen "L"\n\nresource Items\n\n${line}\n`), "l", list).map(
        (diagnostic) => diagnostic.code,
      );
    expect(check('show each item in Items like the samples in "Items"')).toEqual([]);
    expect(check('show each item in Items like the samples in "Mug"')).toEqual([
      "vsp.show.unmatchedText",
    ]);
    expect(check('show "None" when Items is empty')).toEqual([]);
    expect(check('show "Nothing" when Items is empty')).toEqual(["vsp.show.unmatchedText"]);
  });

  it("matches show lines with the text of a hidden Text", () => {
    const badge = parseViewLayout('screen "L"\n\nView\n  Text "3 unread" label=hidden\n');
    const check = (line: string) =>
      pairWith(parseViewSpec(`screen "L"\n\nstate\n  unread: number\n\n${line}\n`), "l", badge).map(
        (diagnostic) => diagnostic.code,
      );
    expect(check('show "3 unread" when unread is not empty')).toEqual([]);
    expect(check('show "4 unread" when unread is not empty')).toEqual(["vsp.show.unmatchedText"]);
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
      `screen "T"\n\nform F @save\n  field a\n    label "${label}"\n    type ${type}\n\naction save\n`,
    );
    return pairWith(spec, "t", controls);
  }

  it.each(["TextArea", "Select", "Radio", "Checkbox", "Switch", "Slider", "Calendar"])(
    "does not let a field of a %s say its type",
    (element) => {
      const diagnostics = diagnoseType(`  ${element} "Agree"`, "password");
      expect(diagnostics).toMatchObject([
        {
          code: "vsp.field.typeElement",
          line: 6,
          column: 10,
          length: 8,
          message: expect.stringContaining(`${element} in t.vl`),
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
    return pairWith(
      parseViewSpec(`${specScreen}\n`),
      "t",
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
        message: expect.stringContaining('"Login" in t.vl'),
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

  it("reports only the missing layout of a spec that has none", () => {
    const spec = parseViewSpec('screen "Sign in"\n\nwhen "Help" is pressed\n  open "Menu"\n');
    expect(validatePair(spec, "orders.vsp", [])).toMatchObject([
      {
        code: "vsp.layout.missing",
        line: 1,
        message: expect.stringContaining("orders.vl"),
      },
    ]);
  });
});

describe("the screen name of a file", () => {
  it.each([
    ["orders.vl", "orders"],
    ["orders.vsp", "orders"],
    ["orders.mobile.vl", "orders"],
    ["orders.mobile.dark.vl", "orders"],
    ["orders-old.vl", "orders-old"],
  ])("of %s is %s", (fileName, name) => {
    expect(screenFileName(fileName)).toBe(name);
  });

  it("finds every layout of a spec, the one without a second name first", () => {
    const fileNames = [
      "orders.tv.vl",
      "orders-old.vl",
      "orders.vsp",
      "orders.vl",
      "invoices.vl",
      "orders.notes.txt",
      "orders.mobile.vl",
    ];
    expect(findLayouts("orders.vsp", fileNames)).toEqual([
      "orders.vl",
      "orders.mobile.vl",
      "orders.tv.vl",
    ]);
    expect(findLayouts("orders.vsp", new Set(["orders.tv.vl", "orders.mobile.vl"]))).toEqual([
      "orders.mobile.vl",
      "orders.tv.vl",
    ]);
  });
});

describe("a file name written with composed or decomposed characters", () => {
  const composed = "주문".normalize("NFC");
  const decomposed = "주문".normalize("NFD");

  it.each([
    ["a composed spec name and decomposed layout names", composed, decomposed],
    ["a decomposed spec name and composed layout names", decomposed, composed],
  ])("pairs %s, and returns the layout names as given", (_name, spec, layouts) => {
    expect(findLayouts(`${spec}.vsp`, [`${layouts}.mobile.vl`, `${layouts}.vl`])).toEqual([
      `${layouts}.vl`,
      `${layouts}.mobile.vl`,
    ]);
  });

  it("is not a second dot in the name of a spec", () => {
    expect(
      validatePair(parseViewSpec('screen "Orders"\n'), `${decomposed}.vsp`, [
        {
          fileName: `${composed}.vl`,
          result: parseViewLayout('screen "Orders"\n\nView\n  Text "All"\n'),
        },
      ]),
    ).toEqual([]);
  });
});

describe("pairing a spec with several layouts", () => {
  function diagnose(body: string, base: string, mobile: string) {
    return validatePair(parseViewSpec(`screen "Orders"\n\n${body}`), "orders.vsp", [
      { fileName: "orders.vl", result: screenLayout(base) },
      { fileName: "orders.mobile.vl", result: screenLayout(mobile) },
    ]);
  }

  it("accepts a button that only one layout has, without a warning", () => {
    expect(
      diagnose('when "Filter" is pressed\n  do filter\n', '  Text "All"', '  Button "Filter"'),
    ).toEqual([]);
  });

  it("accepts labels, typed fields, targets, and texts that are each in one layout", () => {
    const body = `resource Items

form F @save
  field query
    label "Query"
    type password

show "Empty" when Items is empty

disable "Sort" when Items is empty

action save
  success
    close "Help"
    do scroll to "Empty"
`;
    expect(
      diagnose(
        body,
        '  Button "Sort"\n  Checkbox "Query"',
        '  Input "Query"\n  Text "Empty"\n  Overlay "Help"',
      ).filter(({ severity }) => severity !== "warning"),
    ).toEqual([]);
  });

  it("suggests a text of any layout for one that no layout has, and names the layouts", () => {
    expect(
      diagnose(
        'when "Fliter" is pressed\n  do filter\n',
        '  Text "All"',
        '  Button "Filter"',
      ).filter(({ severity }) => severity !== "warning"),
    ).toMatchObject([
      {
        code: "vsp.when.unmatchedLabel",
        message: expect.stringMatching(/orders\.vl.*orders\.mobile\.vl/),
        fix: { text: '"Filter"' },
      },
    ]);
  });

  it("names the layouts whose controls cannot take the type of a field", () => {
    const [diagnostic, ...rest] = diagnose(
      'form F @save\n  field a\n    label "Agree"\n    type password\n\naction save\n',
      '  Checkbox "Agree"',
      '  Switch "Agree"',
    );
    expect(rest).toEqual([]);
    expect(diagnostic?.code).toBe("vsp.field.typeElement");
    expect(diagnostic?.message).toContain("orders.vl");
    expect(diagnostic?.message).toContain("orders.mobile.vl");
  });

  it("names only the layouts that have the control whose field cannot take a type", () => {
    const [diagnostic] = diagnose(
      'form F @save\n  field a\n    label "Agree"\n    type password\n\naction save\n',
      '  Checkbox "Agree"',
      '  Text "All"',
    );
    expect(diagnostic?.code).toBe("vsp.field.typeElement");
    expect(diagnostic?.message).toContain("orders.vl");
    expect(diagnostic?.message).not.toContain("orders.mobile.vl");
  });

  it("warns once, on the screen line, about a button of two layouts that no line mentions", () => {
    expect(diagnose("", '  Button "Filter"', '  Button "Filter"')).toMatchObject([
      {
        code: "vsp.button.unused",
        severity: "warning",
        line: 1,
        message: 'Nothing says what these buttons and links do: "Filter".',
      },
    ]);
  });

  it("warns once about the unused buttons of all layouts together", () => {
    const diagnostics = diagnose("", '  Button "Sort"', '  Button "Filter"');
    expect(diagnostics.map(({ code }) => code)).toEqual(["vsp.button.unused"]);
    expect(diagnostics[0]?.message).toContain('"Sort"');
    expect(diagnostics[0]?.message).toContain('"Filter"');
  });

  it("does not warn about a button that submits a form in any layout", () => {
    expect(
      diagnose(
        'form F @save\n  field a\n    label "Name"\n\naction save\n',
        '  Button "Send"',
        '  Form\n    Input "Name"\n    Button "Send"',
      ),
    ).toEqual([]);
  });

  function diagnoseNames(...screens: string[]) {
    return validatePair(
      parseViewSpec('screen "Orders"\n'),
      "orders.vsp",
      screens.map((screen, index) => ({
        fileName: ["orders.vl", "orders.mobile.vl", "orders.tv.vl"][index] ?? "",
        result: screenLayout('  Text "All"', screen),
      })),
    );
  }

  it("names the one layout whose screen differs and says how to fix it", () => {
    const diagnostics = diagnoseNames('screen "Orders"', 'screen "Order list"');
    expect(diagnostics).toMatchObject([
      {
        code: "vsp.screen.mismatch",
        line: 1,
        message: expect.stringContaining("orders.mobile.vl"),
      },
    ]);
    expect(diagnostics[0]?.message).not.toContain("orders.vl");
    expect(diagnostics[0]?.message).toMatch(/same (`screen`|screen) name/i);
    expect(diagnostics[0]?.fix).toBeUndefined();
  });

  it("reports a screen name that every layout has once, naming them all, and offers it", () => {
    const diagnostics = diagnoseNames('screen "Order list"', 'screen "Order list"');
    expect(diagnostics).toMatchObject([
      { code: "vsp.screen.mismatch", fix: { text: '"Order list"' } },
    ]);
    expect(diagnostics[0]?.message).toContain("orders.vl");
    expect(diagnostics[0]?.message).toContain("orders.mobile.vl");
  });

  it("offers the differing screen name when the other layout has none", () => {
    expect(diagnoseNames('screen "Order list"', "")).toMatchObject([
      { code: "vsp.screen.mismatch", fix: { text: '"Order list"' } },
    ]);
  });

  it("reports each differing screen name without a fix", () => {
    const diagnostics = diagnoseNames('screen "Order list"', 'screen "History"');
    expect(diagnostics.map(({ code, fix }) => [code, fix])).toEqual([
      ["vsp.screen.mismatch", undefined],
      ["vsp.screen.mismatch", undefined],
    ]);
  });

  it("reports only the name of a spec that has a second dot", () => {
    const spec = parseViewSpec('screen "Order list"\n\nwhen "Nope" is pressed\n  do filter\n');
    const layouts = [{ fileName: "orders.vl", result: screenLayout('  Button "Filter"') }];
    for (const paired of [layouts, []]) {
      expect(validatePair(spec, "orders.mobile.vsp", paired)).toMatchObject([
        { code: "vsp.name.dot", message: expect.stringContaining("orders.vsp") },
      ]);
    }
  });
});

describe("in an area", () => {
  const areas = screenLayout(`  Button "Archive"
  Button "Help"
  Text "Summary"
  Section "Details"
    Stack column
      Button "Cancel"
  Tabs
    Tab "History"
      Button "Cancel"
  List "Items"
    Button "Cancel"
  Table "Invoices"
    Row
      Button "Cancel"
  Overlay "Delete order"
    Button "Cancel"
    Button "Archived"
    Link "Help"
    Text "Status"`);

  function parse(line: string) {
    return parseViewSpec(`screen "Orders"\n\n${line}\n`);
  }

  function diagnose(line: string, layouts = [{ fileName: "orders.vl", result: areas }]) {
    return validatePair(parse(line), "orders.vsp", layouts).filter(
      ({ severity }) => severity !== "warning",
    );
  }

  const pressed = (labels: string) => `when ${labels} is pressed\n  do stop`;
  const disabled = (labels: string) =>
    `state\n  isSaving: boolean\n\ndisable ${labels} when isSaving is true`;

  it.each(["Delete order", "Details", "History", "Items", "Invoices"])(
    'accepts when and disable lines in "%s"',
    (area) => {
      expect(areas.diagnostics).toEqual([]);
      for (const line of [pressed(`"Cancel" in "${area}"`), disabled(`"Cancel" in "${area}"`)]) {
        expect([...parse(line).diagnostics, ...diagnose(line)]).toEqual([]);
      }
    },
  );

  it.each([
    ["a when line", pressed('"Cancel" in "Delete ordr"'), 3, 18],
    ["a when line with two texts", pressed('"Cancel" or "Help" in "Delete ordr"'), 3, 28],
    ["a disable line", disabled('"Cancel" in "Delete ordr"'), 6, 21],
  ])("reports once an area that no layout has on %s", (_name, body, line, column) => {
    expect(diagnose(body)).toMatchObject([
      {
        code: "vsp.area.unmatched",
        line,
        column,
        length: 13,
        fix: { line, column, length: 13, text: '"Delete order"' },
      },
    ]);
  });

  it.each(["Archive", "Summary"])('does not take "%s", a Button or a Text, as an area', (name) => {
    expect(diagnose(pressed(`"Cancel" in "${name}"`))).toMatchObject([
      { code: "vsp.area.unmatched" },
    ]);
  });

  it.each([
    ["when", "vsp.when.unmatchedLabel", pressed('"Archive" in "Delete order"'), 3, 6],
    ["disable", "vsp.disable.unmatchedText", disabled('"Archive" in "Delete order"'), 6, 9],
  ])(
    "reports a %s text that is only outside the area, and suggests one inside it",
    (_name, code, body, line, column) => {
      expect(diagnose(body)).toMatchObject([
        {
          code,
          line,
          column,
          length: 9,
          message: expect.stringMatching(/Delete order.*orders\.vl/),
          fix: { line, column, length: 9, text: '"Archived"' },
        },
      ]);
    },
  );

  it("does not count the title of the area as inside it", () => {
    expect(diagnose(pressed('"Details" in "Details"'))).toMatchObject([
      { code: "vsp.when.unmatchedLabel", column: 6, length: 9 },
    ]);
  });

  it("requires the named element inside the area", () => {
    expect(diagnose(pressed('"Help" in "Delete order"'))).toEqual([]);
    expect(diagnose('when Button "Help" in "Delete order" is pressed\n  do stop')).toMatchObject([
      { code: "vsp.when.unmatchedLabel", column: 13, length: 6 },
    ]);
  });

  it("requires an element that can be disabled inside the area", () => {
    expect(diagnose(disabled('"Status" in "Delete order"'))).toMatchObject([
      { code: "vsp.disable.unmatchedText", column: 9, length: 8 },
    ]);
  });

  const twoLayouts = [
    {
      fileName: "orders.vl",
      result: screenLayout('  Button "Close"\n  Overlay "Edit order"\n    Button "Cancel"'),
    },
    {
      fileName: "orders.mobile.vl",
      result: screenLayout('  Button "Print"\n  Overlay "Edit order"\n    Button "Close"'),
    },
  ];

  it("accepts a text that is inside the area in only one layout", () => {
    const line = pressed('"Cancel" or "Close" in "Edit order"');
    expect([...parse(line).diagnostics, ...diagnose(line, twoLayouts)]).toEqual([]);
  });

  it("names every layout when the text is inside the area in none", () => {
    expect(diagnose(pressed('"Print" in "Edit order"'), twoLayouts)).toMatchObject([
      {
        code: "vsp.when.unmatchedLabel",
        column: 6,
        length: 7,
        message: expect.stringMatching(/Edit order.*orders\.vl.*orders\.mobile\.vl/),
      },
    ]);
  });
});

describe("a text in two or more Overlays", () => {
  const dialogs = screenLayout(`  Button "Save"
  Overlay "Delete order"
    Section "Reason"
      Button "Cancel"
    Button "Close"
    Button "Save"
    Button "Help"
    Button "Print"
    Stack column
      Button "Print"
  Overlay "Edit order"
    Button "Cancel"
    Button "Close"
    Link "Help"`);

  function diagnose(body: string, layouts = [{ fileName: "orders.vl", result: dialogs }]) {
    const spec = parseViewSpec(`screen "Orders"\n\n${body}\n`);
    expect(spec.diagnostics.filter(({ severity }) => severity !== "warning")).toEqual([]);
    return validatePair(spec, "orders.vsp", layouts).filter(
      ({ severity }) => severity !== "warning",
    );
  }

  const when = (target: string, interaction = "is pressed") =>
    `when ${target} ${interaction}\n  do stop`;
  const disable = (target: string) => `disable ${target} when isSaving is true`;
  const state = "state\n  isSaving: boolean\n\n";

  it.each([
    ["when", when('"Cancel"'), 3, 6],
    ["disable", `${state}${disable('"Cancel"')}`, 6, 9],
  ])("needs in on a %s line", (_keyword, body, line, column) => {
    const diagnostics = diagnose(body);
    expect(diagnostics).toMatchObject([{ code: "vsp.area.required", line, column, length: 8 }]);
    const message = diagnostics[0]?.message;
    expect(message).toMatch(/\badd\b.*\bin\b/i);
    expect(message).toContain('"Delete order"');
    expect(message).toContain('"Edit order"');
    expect(message).toContain("orders.vl");
    expect(diagnostics[0]?.fix).toBeUndefined();
  });

  it("reports each ambiguous text of a list", () => {
    expect(diagnose(when('"Cancel" or "Close"'))).toMatchObject([
      { code: "vsp.area.required", column: 6 },
      { code: "vsp.area.required", column: 18 },
    ]);
  });

  it.each([
    ["on the screen and in one Overlay", '"Save"'],
    ["twice in one Overlay", '"Print"'],
  ])("does not need in for a text %s", (_name, target) => {
    expect(diagnose(`${state}${disable(target)}\n\n${when(target)}`)).toEqual([]);
  });

  it("does not need in for a text in two Sections", () => {
    const sections = screenLayout(
      '  Section "A"\n    Button "Cancel"\n  Section "B"\n    Button "Cancel"',
    );
    expect(diagnose(when('"Cancel"'), [{ fileName: "orders.vl", result: sections }])).toEqual([]);
  });

  it("counts the Overlays of each layout separately", () => {
    const overlay = (title: string) => screenLayout(`  Overlay "${title}"\n    Button "Cancel"`);
    expect(
      diagnose(when('"Cancel"'), [
        { fileName: "orders.vl", result: overlay("A") },
        { fileName: "orders.mobile.vl", result: overlay("B") },
      ]),
    ).toEqual([]);
  });

  it("names the layout that has the two Overlays", () => {
    const plain = screenLayout('  Button "Cancel"');
    const [diagnostic, ...rest] = diagnose(when('"Cancel"'), [
      { fileName: "orders.vl", result: plain },
      { fileName: "orders.mobile.vl", result: dialogs },
    ]);
    expect(rest).toEqual([]);
    expect(diagnostic?.code).toBe("vsp.area.required");
    expect(diagnostic?.message).toContain("orders.mobile.vl");
    expect(diagnostic?.message).not.toContain("orders.vl");
  });

  it.each([
    ["when", `${when('"Cancel" in "Delete order"')}\n\n${when('"Cancel"')}`],
    [
      "when, with an area inside the Overlay,",
      `${when('"Cancel" in "Reason"')}\n\n${when('"Cancel"')}`,
    ],
    ["disable", `${state}${disable('"Cancel" in "Delete order"')}\n${disable('"Cancel"')}`],
    [
      "when, with a list of texts,",
      `${when('"Close" or "Cancel" in "Delete order"')}\n\n${when('"Cancel"')}`,
    ],
  ])("does not count an Overlay that another %s line names with in", (_name, body) => {
    expect(diagnose(body)).toEqual([]);
  });

  const three = screenLayout(
    ["A", "B", "C"].map((title) => `  Overlay "${title}"\n    Button "Cancel"`).join("\n"),
  );

  it("still needs in when two Overlays are left unnamed", () => {
    const body = `${when('"Cancel" in "A"')}\n\n${when('"Cancel"')}`;
    expect(diagnose(body, [{ fileName: "orders.vl", result: three }])).toMatchObject([
      { code: "vsp.area.required", line: 6 },
    ]);
  });

  it.each([
    [
      "an in line of another interaction",
      `${when('"Cancel" in "Delete order"', "is long-pressed")}\n\n${when('"Cancel"')}`,
      6,
    ],
    [
      "a when line with in, on a disable line",
      `${state}${disable('"Cancel"')}\n\n${when('"Cancel" in "Delete order"')}`,
      6,
    ],
    [
      "a disable line with in, on a when line",
      `${state}${disable('"Cancel" in "Delete order"')}\n\n${when('"Cancel"')}`,
      8,
    ],
    [
      "an in line about another text",
      `${when('"Close" in "Delete order"')}\n\n${when('"Cancel"')}`,
      6,
    ],
    [
      "a disable line with in about another text",
      `${state}${disable('"Close" in "Delete order"')}\n${disable('"Cancel"')}`,
      7,
    ],
  ])("is not satisfied by %s", (_name, body, line) => {
    expect(diagnose(body)).toMatchObject([{ code: "vsp.area.required", line }]);
  });

  it.each([
    ["an area without quotes", 'when "Cancel" in A is pressed'],
    ["an unterminated area", 'when "Cancel" in "A is pressed'],
    ["a misspelled interaction", 'when "Cancel" is presed'],
    ["a text after the area", 'when "Cancel" in "A" or "Cancel" is pressed'],
  ])("does not ask for in on a when line with %s", (_name, line) => {
    const spec = parseViewSpec(`screen "Orders"\n\n${line}\n  do stop\n`);
    expect(spec.diagnostics.filter(({ severity }) => severity !== "warning")).not.toEqual([]);
    const diagnostics = validatePair(spec, "orders.vsp", [
      { fileName: "orders.vl", result: three },
    ]);
    expect(diagnostics.filter(({ code }) => code === "vsp.area.required")).toEqual([]);
  });

  it("counts only elements that can be disabled for a disable line", () => {
    const mixed = screenLayout(
      '  Overlay "A"\n    Button "Reason"\n  Overlay "B"\n    Section "Reason"\n      Text "Why"',
    );
    const layouts = [{ fileName: "orders.vl", result: mixed }];
    expect(diagnose(`${state}${disable('"Reason"')}`, layouts)).toEqual([]);
  });

  it("leaves to the plain line the elements that a when Button line with in does not name", () => {
    const mixed = screenLayout(
      '  Overlay "A"\n    Button "Alerts"\n    Switch "Alerts"\n  Overlay "B"\n    Button "Alerts"',
    );
    const body = `${when('Button "Alerts" in "A"')}\n\n${when('"Alerts"')}`;
    expect(diagnose(body, [{ fileName: "orders.vl", result: mixed }])).toMatchObject([
      { code: "vsp.area.required", line: 6 },
    ]);
  });

  it("does not ask for in on a disable line that has it", () => {
    const layouts = [{ fileName: "orders.vl", result: three }];
    expect(diagnose(`${state}${disable('"Cancel" in "A"')}`, layouts)).toEqual([]);
  });

  it("reports a text once when two layouts have it in two Overlays", () => {
    const layouts = [
      { fileName: "orders.vl", result: dialogs },
      { fileName: "orders.mobile.vl", result: dialogs },
    ];
    expect(diagnose(when('"Cancel"'), layouts)).toMatchObject([{ code: "vsp.area.required" }]);
  });

  it("counts only Buttons for a when Button line", () => {
    expect(diagnose(when('Button "Help"'))).toEqual([]);
    expect(diagnose(when('"Help"'))).toMatchObject([{ code: "vsp.area.required" }]);
  });
});

describe("buttons and links that no line reaches", () => {
  const cancel = `  Overlay "Delete order"
    Button "Cancel"
  Overlay "Edit order"
    Button "Cancel"`;

  function diagnose(body: string, base: string, mobile?: string) {
    const spec = parseViewSpec(`screen "Orders"\n\n${body}\n`);
    expect(spec.diagnostics.filter(({ severity }) => severity !== "warning")).toEqual([]);
    return validatePair(spec, "orders.vsp", [
      { fileName: "orders.vl", result: screenLayout(base) },
      ...(mobile === undefined
        ? []
        : [{ fileName: "orders.mobile.vl", result: screenLayout(mobile) }]),
    ]);
  }

  /** The names the one warning lists, sorted. */
  function warned(body: string, base: string, mobile?: string): string[] {
    const diagnostics = diagnose(body, base, mobile);
    expect(diagnostics).toMatchObject([{ code: "vsp.button.unused", severity: "warning" }]);
    const list = /^Nothing says what these buttons and links do: (.*)\.$/.exec(
      diagnostics[0]?.message ?? "",
    )?.[1];
    return list?.split(", ").toSorted() ?? [];
  }

  const when = (target: string) => `when ${target} is pressed\n  do stop`;

  it("names the area of the place that an in line leaves out", () => {
    expect(warned(when('"Cancel" in "Delete order"'), cancel)).toEqual([
      '"Cancel" in "Edit order"',
    ]);
  });

  it("names the area of each text that an in line with a list leaves out", () => {
    const both = `  Overlay "Delete order"
    Button "Close"
    Button "Cancel"
  Overlay "Edit order"
    Button "Close"
    Button "Cancel"`;
    expect(warned(when('"Close" or "Cancel" in "Delete order"'), both)).toEqual([
      '"Cancel" in "Edit order"',
      '"Close" in "Edit order"',
    ]);
  });

  it.each([
    [
      "in lines name every area",
      `${when('"Cancel" in "Delete order"')}\n\n${when('"Cancel" in "Edit order"')}`,
    ],
    [
      "a line without in takes the rest",
      `${when('"Cancel" in "Delete order"')}\n\n${when('"Cancel"')}`,
    ],
  ])("does not warn when %s", (_name, body) => {
    expect(diagnose(body, cancel)).toEqual([]);
  });

  it("names the innermost area around the place", () => {
    const nested = `  Overlay "Delete order"
    Button "Cancel"
  Overlay "Edit order"
    Section "Footer"
      Button "Cancel"`;
    expect(warned(when('"Cancel" in "Delete order"'), nested)).toEqual(['"Cancel" in "Footer"']);
    expect(
      diagnose(
        `${when('"Cancel" in "Delete order"')}\n\n${when('"Cancel" in "Edit order"')}`,
        nested,
      ),
    ).toEqual([]);
  });

  it("skips an area that also holds a place a line already reaches", () => {
    const footers = ["A", "B"]
      .map((title) => `  Overlay "${title}"\n    Section "Footer"\n      Button "Cancel"`)
      .join("\n");
    expect(warned(when('"Cancel" in "A"'), footers)).toEqual(['"Cancel" in "B"']);
  });

  it("names the outer area when the line that reaches a place in it is narrower", () => {
    const nested =
      '  Overlay "B"\n    Button "Cancel"\n    Section "Footer"\n      Button "Cancel"';
    expect(warned(when('"Cancel" in "Footer"'), nested)).toEqual(['"Cancel" in "B"']);
  });

  it("skips an inner area whose line would take over a place another line reaches", () => {
    const footers = `  Overlay "Delete"
    Section "Footer"
      Button "Cancel"
  Overlay "Edit"
    Section "Header"
      Button "Cancel"
    Section "Footer"
      Button "Cancel"`;
    const lines = `${when('"Cancel" in "Delete"')}\n\n${when('"Cancel" in "Header"')}`;
    expect(warned(lines, footers)).toEqual(['"Cancel" in "Edit"']);
  });

  it("names only the text when a line in any area of the place would take over another", () => {
    const footers = `  Section "Footer"
    Button "Cancel"
  Overlay "A"
    Section "Footer"
      Button "Cancel"`;
    expect(warned(when('"Cancel" in "A"'), footers)).toEqual(['"Cancel"']);
  });

  it("names only the text of a place outside every area", () => {
    const filters = '  Button "Clear"\n  Section "Filters"\n    Button "Clear"';
    expect(warned(when('"Clear" in "Filters"'), filters)).toEqual(['"Clear"']);
  });

  it("covers only Buttons with a when Button line", () => {
    const help = '  Overlay "Guide"\n    Button "Help"\n    Link "Help"';
    expect(warned(when('Button "Help" in "Guide"'), help)).toEqual(['"Help"']);
  });

  it("writes once a text that no in line names, though it is in two areas", () => {
    expect(warned("", cancel)).toEqual(['"Cancel"']);
  });

  it("writes once two uncovered places of the same name", () => {
    const twice = `  Overlay "Delete order"
    Button "Cancel"
  Overlay "Edit order"
    Button "Cancel"
    Link "Cancel"`;
    expect(warned(when('"Cancel" in "Delete order"'), twice)).toEqual(['"Cancel" in "Edit order"']);
  });

  it.each([
    ["the first", cancel, '  Overlay "Delete order"\n    Button "Cancel"'],
    ["the second", '  Overlay "Delete order"\n    Button "Cancel"', cancel],
    ["both", cancel, cancel],
  ])("warns once about a place left out in %s of two layouts", (_name, base, mobile) => {
    expect(warned(when('"Cancel" in "Delete order"'), base, mobile)).toEqual([
      '"Cancel" in "Edit order"',
    ]);
  });

  it("writes each name once when the layouts leave out different places", () => {
    expect(
      warned(
        when('"Cancel" in "Delete order"'),
        cancel,
        '  Button "Cancel"\n  Overlay "Delete order"\n    Button "Cancel"',
      ),
    ).toEqual(['"Cancel"', '"Cancel" in "Edit order"']);
  });

  it.each([
    [
      "submits a form",
      'form F @send\n  field a\n    label "Name"\n\naction send',
      '  Form\n    Input "Name"\n    Button "Save"\n  Overlay "Edit order"\n    Button "Save"',
      '"Save" in "Edit order"',
    ],
    [
      "has the name of the action of a form",
      'form F @cancel\n  field a\n    label "Name"\n\naction cancel',
      `  Input "Name"\n${cancel}`,
      '"Cancel" in "Delete order"',
    ],
  ])("does not warn about a button that %s", (_name, form, layout, target) => {
    expect(diagnose(`${form}\n\n${when(target)}`, layout)).toEqual([]);
  });
});
