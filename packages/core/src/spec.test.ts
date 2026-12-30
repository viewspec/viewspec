import { describe, expect, it } from "vitest";
import { keywords, parseViewSpec, stepNames, type Diagnostic } from "./index.js";

function diagnose(body: string): Diagnostic[] {
  return parseViewSpec(`screen "Test"\n\n${body}\n`).diagnostics;
}

const isNotUnused = ({ code }: Diagnostic) => !code.endsWith(".unused");

const codesOf = (body: string) =>
  diagnose(body)
    .filter(isNotUnused)
    .map((diagnostic) => diagnostic.code);

/** Lists the swaps of two letters and the dropped letters, but no step word. */
function misspell(word: string): string[] {
  const at = [...word].map((_, index) => index);
  const swaps = at
    .slice(1)
    .map((i) => word.slice(0, i - 1) + word.charAt(i) + word.charAt(i - 1) + word.slice(i + 1));
  const drops = at.map((i) => word.slice(0, i) + word.slice(i + 1));
  return [...new Set([...swaps, ...drops])].filter(
    (variant) => variant !== "" && !stepNames.includes(variant),
  );
}

describe("ViewSpec vocabulary", () => {
  it.each([
    'when "Open" is pressed\n  open "Menu"',
    'when "Name" is pointed at or focused\n  toggle "Card"',
    'when Section "Settings" is pressed\n  toggle "Settings"',
    'when "Previous" or "Next" is pressed\n  do copy the address of that page',
    'when "A, or B", "C", or "D" changes\n  close "Menu"',
    'state\n  goal: number\n\nshow goal in "350"\n\nwhen "Add" is pressed\n  update goal "10 more"',
    'resource Items\n\nshow "None" when Items is empty\n\nshow each item in Items like the samples in "Items"',
    "shared Cart\n  items: list of text\n  code: optional text\n  paid: boolean\n  due: optional list of date",
    'show "Newest" when "Messages" is not at the end\n\nshow "Top" when "Messages" is at the start',
    'when "Messages" is scrolled to the end\n  do load more\n\nwhen Section "A" or "B" comes into view\n  do mark it',
    'when "Save" is pressed\n  run save\n\naction save\n  success\n    persist token\n    do 로그인 화면으로 돌아간다',
    'when "A" is pressed\n  do copy the code\n  do mark the row in "Rows"',
    'when "Save" is pressed\n  run save\n\naction save\n  success\n    do copy the code\n    do say "Done"',
    'form F @a\n  field b\n    label "B"\n\naction a',
    'resource Items\n\nstate\n  done: boolean\n\nshared Cart\n  paid: boolean\n\ndisable "A" when done is true\ndisable "B" when paid is false\ndisable "C" when Items is empty\ndisable "C" when Items is not empty',
    'form F @a\n  field b\n    label "B"\n    type password\n  field c\n    label "C"\n    type number\n  field d\n    label "D"\n    type date\n  field e\n    label "E"\n    type datetime\n  field f\n    label "F"\n    type file\n\naction a',
  ])("accepts %s", (body) => {
    expect(diagnose(body)).toEqual([]);
  });

  it.each([
    ["when without an interaction", 'when "Open"\n  open "A"', "vsp.when.syntax"],
    ["when without a step", 'when "Open" is pressed', "vsp.when.empty"],
    ["when with an unknown element", 'when Panel "A" is pressed\n  open "A"', "vsp.when.syntax"],
    ["labels without or", 'when "A" "B" is pressed\n  open "A"', "vsp.when.syntax"],
    ["an interaction that needs a pointer", 'when "A" is hovered\n  open "A"', "vsp.when.syntax"],
    ["words after a screen line", 'when the screen opens now\n  open "A"', "vsp.when.syntax"],
    [
      "words after a condition",
      'resource Items\n\nwhen Items becomes empty now\n  open "A"',
      "vsp.when.syntax",
    ],
    ["an undeclared value", 'when "A" is pressed\n  update goal', "vsp.update.name"],
    ["a missing action", 'when "A" is pressed\n  run save', "vsp.run.action"],
    ["an unquoted target", 'when "A" is pressed\n  open Menu', "vsp.argument.value"],
    [
      "a note without quotes",
      'state\n  a: text\n\nwhen "A" changes\n  update a more',
      "vsp.argument.value",
    ],
    [
      "a line below a step",
      'when "A" is pressed\n  open "B"\n    close "C"',
      "vsp.child.unexpected",
    ],
    ["do without words", 'when "A" is pressed\n  do', "vsp.argument.value"],
    [
      "a line below a do step",
      'when "A" is pressed\n  do copy it\n    close "C"',
      "vsp.child.unexpected",
    ],
    ["show of an undeclared value", 'show goal in "350"', "vsp.show.name"],
    ["a position without at the", 'show "Newest" when "Messages" is end', "vsp.show.syntax"],
    ["a region of an unknown form", 'show Newest when "A" "B" is at the end', "vsp.show.syntax"],
    ["show in another form", 'show "None" if Items is empty', "vsp.show.syntax"],
    [
      "an unknown condition of disable",
      'state\n  done: boolean\n\ndisable "A" when done is ready',
      "vsp.disable.syntax",
    ],
    [
      "an element name in disable",
      'state\n  done: boolean\n\ndisable Button "A" when done is true',
      "vsp.disable.syntax",
    ],
    [
      "a list of labels in disable",
      'state\n  done: boolean\n\ndisable "A" or "B" when done is true',
      "vsp.disable.syntax",
    ],
    [
      "a line below disable",
      'state\n  done: boolean\n\ndisable "A" when done is true\n  do stop',
      "vsp.child.unexpected",
    ],
    [
      "a repeated disable",
      'state\n  done: boolean\n\ndisable disable "A" when done is true',
      "vsp.disable.syntax",
    ],
    [
      "words after the condition of disable",
      'state\n  done: boolean\n\ndisable "A" when done is true now',
      "vsp.disable.syntax",
    ],
    [
      "a text as the value of disable",
      'state\n  done: boolean\n\ndisable "A" when "B" is true',
      "vsp.disable.syntax",
    ],
    [
      "disable below a when line, without a second error for its value",
      'when "A" is pressed\n  disable "B" when nope is true',
      "vsp.step.unknown",
    ],
    ["an unknown type", "state\n  a: money", "vsp.state.type"],
    ["run under success", "action a\n  success\n    run b\n\naction b", "vsp.child.unexpected"],
    ["a missing resource", 'when "A" is pressed\n  invalidate Items', "vsp.invalidate.resource"],
    ["an object property as a keyword", "constructor", "vsp.keyword.topLevel"],
    ["a list of an undeclared resource", "state\n  a: list of Items", "vsp.state.type"],
    [
      "a pattern that languages read differently",
      'form F @a\n  field b\n    label "B"\n    validation\n      regex "\\d+"\n\naction a',
      "vsp.regex.portable",
    ],
    [
      "a missing number",
      'form F @a\n  field b\n    label "B"\n    validation\n      min\n\naction a',
      "vsp.argument.value",
    ],
    ["an extra argument", "action open\n  success now", "vsp.argument.value"],
    [
      "a line below an input",
      "action open\n  input\n    email\n      required",
      "vsp.child.unexpected",
    ],
  ])("rejects %s", (_name, body, code) => {
    expect(codesOf(body)).toEqual([code]);
  });

  it.each([
    ["top-level keyword", "acton save", { column: 1, length: 5, text: "action" }],
    ["element", 'when Buton "A" is pressed\n  open "A"', { column: 6, length: 5, text: "Button" }],
    [
      "interaction",
      'when "A" is presed\n  open "A"',
      { column: 10, length: 9, text: "is pressed" },
    ],
    [
      "action name",
      'when "A" is pressed\n  run sav\n\naction save',
      { column: 7, length: 3, text: "save" },
    ],
    [
      "unquoted text",
      'when "A" is pressed\n  transition Home',
      { column: 14, length: 4, text: '"Home"' },
    ],
    ["type", "resource Songs\n\nstate\n  a: optional song", { column: 15, text: "Songs" }],
    [
      "field type",
      'form F @a\n  field b\n    label "B"\n    type pasword\n\naction a',
      { column: 10, length: 7, text: "password" },
    ],
    ["space in a type", "state\n  a:text", { column: 3, text: "a: text" }],
    ["value", 'state\n  goal: number\n\nshow gaol in "3"', { column: 6, length: 4, text: "goal" }],
  ])("suggests a replacement for a wrong %s", (_name, body, fix) => {
    expect(diagnose(body).find((diagnostic) => diagnostic.fix)?.fix).toMatchObject(fix);
  });

  it.each(["A", '"A" and "B"', '"A","B"', '"A" or "B" or "C"'])(
    "offers no useless fix for the labels %s",
    (labels) => {
      const [first] = diagnose(`when ${labels} is pressed\n  open "A"`);
      expect(first?.code).toBe("vsp.when.syntax");
      expect(first?.fix).toBeUndefined();
    },
  );

  it.each([
    "disable A when done is flase",
    "disable Button when done is flase",
    'disable "A" when "B" is true',
    'disable "A" when is_done is flase',
    'disable "A" when done is ready',
    'disable "A" if done is flase',
    'disable "A" when "B" is flase',
    'disable "A"  when done is flase',
    'disable "A" when done isnt true',
    'disable "A" when done is untrue',
    'disable "A" when done is unempty',
    'disable "A" when done != true',
    'disable "A" when done no empty',
    'disable "A" when done is !true',
    'disable "A" when done is Untrue',
  ])("offers no fix that would leave %s wrong", (line) => {
    const diagnostics = diagnose(`state\n  done: boolean\n\n${line}`);
    expect(diagnostics).toMatchObject([{ code: "vsp.disable.syntax" }]);
    expect(diagnostics[0]?.fix).toBeUndefined();
  });

  it("names the four conditions for an unknown condition of disable", () => {
    const [first] = diagnose('state\n  done: boolean\n\ndisable "A" when done is ready');
    for (const condition of ["is true", "is false", "is empty", "is not empty"]) {
      expect(first?.message).toContain(condition);
    }
  });

  it.each([
    ["quotes", `when "${'\\"'.repeat(50_000)}`],
    ["quotes in show", `show "${'\\"'.repeat(50_000)}`],
    ["spaces", `when "A${" ".repeat(50_000)}x`],
  ])("reads a long unclosed line of %s quickly", (_name, line) => {
    const start = performance.now();
    diagnose(line);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it.each([
    ['opne "More"', 4, 'Did you mean "open"?'],
    ["zebra crossing", 5, "start it with do"],
    ['oen "More"', 3, 'Did you mean "open"?'],
  ])("reports the unknown first word of %s as an error", (line, length, advice) => {
    const diagnostics = diagnose(`when "Help" is pressed\n  ${line}`);
    expect(diagnostics).toMatchObject([
      {
        code: "vsp.step.unknown",
        line: 4,
        column: 3,
        length,
        message: expect.stringContaining(advice),
      },
    ]);
    expect(diagnostics[0]?.severity).toBeUndefined();
  });

  it("reports a line below an unknown step as well", () => {
    expect(codesOf('when "A" is pressed\n  copy it\n    close "C"')).toEqual([
      "vsp.step.unknown",
      "vsp.child.unexpected",
    ]);
  });

  it("reports only the missing quote of an unknown step that is not closed", () => {
    expect(codesOf('when "A" is pressed\n  opne "Menu')).toEqual(["string.unterminated"]);
  });

  it.each(keywords.map(({ name }) => name))(
    "reports an unknown step for every swap and dropped letter of %s under when and success",
    (name) => {
      const accepted = misspell(name).flatMap((variant) =>
        [
          `when "Help" is pressed\n  ${variant} "More"`,
          `action a\n  success\n    ${variant} "More"`,
        ].filter((body) => !codesOf(body).includes("vsp.step.unknown")),
      );
      expect(accepted).toEqual([]);
    },
  );
});

describe("in after the labels", () => {
  it.each([
    'when "Cancel" in "Delete order" is pressed\n  close "Delete order"',
    'when Button "Cancel" in "Delete order" is pressed\n  close "Delete order"',
    'when "Cancel" or "Close" in "Edit order" is pressed\n  close "Edit order"',
    'state\n  isSaving: boolean\n\ndisable "Cancel" in "Edit order" when isSaving is true',
  ])("accepts %s", (body) => {
    expect(diagnose(body)).toEqual([]);
  });

  it.each([
    ["in on a screen line", 'when the screen in "A" opens\n  do stop', "vsp.when.syntax"],
    [
      "in on a line about a value",
      'state\n  isDriving: boolean\n\nwhen isDriving in "A" becomes true\n  do stop',
      "vsp.when.syntax",
    ],
    ["in twice on a when line", 'when "A" in "X" in "Y" is pressed\n  do stop', "vsp.when.syntax"],
    [
      "in twice on a disable line",
      'state\n  v: boolean\n\ndisable "A" in "X" in "Y" when v is true',
      "vsp.disable.syntax",
    ],
  ])("rejects %s", (_name, body, code) => {
    expect(codesOf(body)).toEqual([code]);
  });

  it("does not read another word that contains in as in", () => {
    expect(codesOf('when "A" into "B" is pressed\n  do stop')).toEqual(["vsp.when.syntax"]);
  });

  it("says that in comes once, after the last text, when a text follows the area", () => {
    const diagnostics = diagnose('when "A" in "X" or "B" is pressed\n  do stop');
    expect(diagnostics).toMatchObject([{ code: "vsp.when.syntax" }]);
    expect(diagnostics[0]?.message).toMatch(/\bonce\b/);
    expect(diagnostics[0]?.message).toContain("after the last");
  });

  it("offers the fix of a wrong condition on a disable line with in", () => {
    const diagnostics = diagnose(
      'state\n  isSaving: boolean\n\ndisable "Cancel" in "Edit order" when isSaving is tru',
    );
    expect(diagnostics.filter(isNotUnused)).toMatchObject([
      { code: "vsp.disable.syntax", fix: { column: 48, length: 6, text: "is true" } },
    ]);
  });
});

describe("when lines that start without the user", () => {
  const declared = "state\n  isDriving: boolean\n\nresource Trips\n\naction save";
  const subjects = [
    "when isDriving becomes true",
    "when isDriving becomes false",
    "when Trips becomes empty",
    "when Trips becomes not empty",
    "when the screen opens",
    "when the screen closes",
  ];

  it.each(subjects)("accepts %s followed by steps", (line) => {
    const steps = '  close "Menu"\n  run save\n  do stop the guidance';
    expect(codesOf(`${declared}\n\n${line}\n${steps}`)).toEqual([]);
  });

  it.each(subjects)("reports only the missing step of %s", (line) => {
    expect(codesOf(`${declared}\n\n${line}`)).toEqual(["vsp.when.empty"]);
  });
});

describe("earlier notation", () => {
  it.each([
    ["trigger", 'trigger "Open" @open', undefined],
    ["on", 'when "A" is pressed\n  open "B"\n\non hover', undefined],
    ["local", "local LoginState\n  a: text", "state"],
    ["string", "state\n  a: string", "text"],
    ["string[]", "state\n  a: string[]", "list of text"],
    ["?", "state\n  a?: number", "a: optional number"],
  ])("says what replaces %s", (_name, body, text) => {
    const [first, ...rest] = diagnose(body).filter(isNotUnused);
    expect(rest).toEqual([]);
    expect(first).toMatchObject({ code: "vsp.syntax.earlier" });
    expect(first?.fix?.text).toBe(text);
  });

  it.each([
    ["text", []],
    ["select", ["Select"]],
    ["checkbox", ["Checkbox", "Switch"]],
    ["radio", ["Radio"]],
    ["textarea", ["TextArea"]],
  ])("says to remove the line of the field type %s and names its element", (type, elements) => {
    const diagnostics = diagnose(
      `form F @a\n  field b\n    label "B"\n    type ${type}\n\naction a`,
    );
    expect(diagnostics).toEqual([
      expect.objectContaining({
        code: "vsp.field.type",
        line: 6,
        column: 10,
        length: type.length,
        message: expect.stringMatching(/remove.*password/is),
        fix: expect.objectContaining({
          title: "Remove this line",
          line: 6,
          text: "",
          removesLine: true,
        }),
      }),
    ]);
    expect(diagnostics[0]?.severity).toBeUndefined();
    expect(
      diagnostics[0]?.message.match(/\b(Select|Checkbox|Switch|Radio|TextArea)\b/g) ?? [],
    ).toEqual(elements);
  });

  it("does not say to remove a line that is not a type with a wrong value", () => {
    const [first, ...others] = diagnose(
      'form F @a\n  field b\n    label "B"\n    validation\n      min text\n\naction a',
    );
    expect(others).toEqual([]);
    expect(first?.code).toBe("vsp.argument.value");
    expect(first?.message).not.toMatch(/remove/i);
    expect(first?.fix).toBeUndefined();
  });
});

describe("a uses line", () => {
  it.each([
    ["a relative path", 'uses "./a.vl"'],
    ["an absolute path", 'uses "/etc/a.vl"'],
    ["a path with a drive letter", 'uses "C:\\\\a.vl"'],
    ["an unterminated path", 'uses "./a.vl'],
    ["no path", "uses"],
  ])("is one error that offers to remove it, with %s", (_name, line) => {
    const result = parseViewSpec(`screen "S"\n\n${line}\n`);
    expect(result.diagnostics).toMatchObject([
      {
        code: "vsp.uses.removed",
        line: 3,
        column: 1,
        message: expect.stringMatching(/remove/i),
        fix: {
          title: expect.stringMatching(/remove/i),
          line: 3,
          text: "",
          removesLine: true,
        },
      },
    ]);
    expect(result.diagnostics[0]?.message).toContain(".vl");
    expect(result.diagnostics[0]?.severity).toBeUndefined();
    expect(result).not.toHaveProperty("uses");
  });

  it("reports a line indented under it as well", () => {
    expect(parseViewSpec('screen "S"\n\nuses "./a.vl"\n  "./b.vl"\n').diagnostics).toMatchObject([
      { code: "vsp.uses.removed", line: 3 },
      { code: "vsp.child.unexpected", line: 4 },
    ]);
  });

  it("is not needed by a document", () => {
    expect(parseViewSpec('screen "S"\n').diagnostics).toEqual([]);
  });
});

describe("repeated lines", () => {
  const header = 'screen "S"\n\n';
  const codes = (body: string) =>
    parseViewSpec(`${header}${body}\n`)
      .diagnostics.filter(isNotUnused)
      .map((diagnostic) => diagnostic.code);

  it.each([
    ["state property", "state\n  x: text\n  x: number"],
    ["input entry", "action a\n  input\n    x\n    x"],
    ["output entry", "action a\n  output\n    x\n    x"],
    [
      "exception",
      'action a\n  exception\n    network\n      message "A"\n    network\n      message "B"',
    ],
    ["states", "state\n  x: text\n\nstate\n  y: text"],
    ["actions", "action a\n\naction a"],
    ["forms with other actions", "form F @a\n\nform F @b\n\naction a\n\naction b"],
    ["fields", 'form F @a\n  field b\n    label "B"\n  field b\n    label "C"\n\naction a'],
    ["messages", 'action a\n  exception\n    network\n      message "A"\n      message "B"'],
  ])("rejects two %s", (_name, body) => {
    expect(codes(body)).toEqual(["vsp.keyword.duplicate"]);
  });

  it("accepts several steps, patterns, and interactions for one label", () => {
    expect(
      codes(`when "A" is pressed
  open "B"
  open "C"

when "A" is long-pressed
  do copy it
  do copy it`),
    ).toEqual([]);
  });

  it.each([
    ["state properties", "state\n  first-name: text\n  first-last: text"],
    ["inputs", "action save\n  input\n    user.email\n    user.name"],
    ["inputs with a colon", "action save\n  input\n    user:email\n    user:name"],
    ["actions", "action save user\n\naction save item"],
    ["actions without a name", "action @save\n\naction @load"],
    ["fields with an @", "form F @a\n  field user@home\n  field user@work\n\naction a"],
    ["fields", "form F @a\n  field first name\n  field first address\n\naction a"],
    ["state properties without a name", "state\n  : text\n  : number"],
    [
      "exceptions",
      'action save\n  exception\n    not found\n      message "A"\n    not allowed\n      message "B"',
    ],
  ])("does not take different invalid names for the same one: %s", (_name, body) => {
    expect(codes(body)).not.toContain("vsp.keyword.duplicate");
  });
});

it.each(["length -1", "length 2.5"])("rejects %s", (rule) => {
  const { diagnostics } = parseViewSpec(
    `screen "S"\n\nform F @a\n  field b\n    label "B"\n    validation\n      ${rule}\n\naction a\n`,
  );
  expect(diagnostics.map((diagnostic) => diagnostic.code)).toEqual(["vsp.argument.value"]);
});

describe("unused names", () => {
  const unusedOf = (body: string) =>
    diagnose(body)
      .filter((diagnostic) => diagnostic.code.endsWith(".unused"))
      .map(({ code, severity, line, column, length }) => ({
        code,
        severity,
        line,
        column,
        length,
      }));

  it.each([
    ["an action", "action save", "vsp.action.unused", "save", 3, 8],
    ["a resource", "resource Products", "vsp.resource.unused", "Products", 3, 10],
    [
      "a state value",
      'state\n  used: number\n  goal: number\n\nshow used in "1"',
      "vsp.state.unused",
      "goal",
      5,
      3,
    ],
  ])("warns about %s that nothing uses", (_name, body, code, name, line, column) => {
    expect(unusedOf(body)).toEqual([
      { code, severity: "warning", line, column, length: name.length },
    ]);
    expect(diagnose(body)[0]?.message).toContain(name);
  });

  /** Each body is followed by a resource that nothing uses, so it must be the only warning. */
  it.each([
    ["a form that names the action", 'form F @save\n  field b\n    label "B"\n\naction save'],
    ["a run line", 'when "Save" is pressed\n  run save\n\naction save'],
    ["show of a state value", 'state\n  goal: number\n\nshow goal in "350"'],
    ["show of a resource", 'resource Items\n\nshow "350" when Items is empty'],
    ["show when a value is true", 'state\n  done: boolean\n\nshow "Done" when done is true'],
    ["a change of a state value", "state\n  done: boolean\n\nwhen done becomes true\n  do stop"],
    ["a change of a resource", "resource Items\n\nwhen Items becomes not empty\n  do stop"],
    [
      "show each item of a resource",
      'resource Items\n\nshow each item in Items like the samples in "Items"',
    ],
    ["update", 'state\n  goal: number\n\nwhen "Add" is pressed\n  update goal'],
    [
      "the note of an update",
      'state\n  goal: number\n  step: number\n\nwhen "Add" is pressed\n  update goal "step more"',
    ],
    ["persist", 'state\n  token: text\n\nwhen "A" is pressed\n  persist token'],
    ["invalidate", 'resource Items\n\nwhen "A" is pressed\n  invalidate Items'],
    [
      "a word of a do line under when",
      'state\n  cart: list of text\n\nwhen "A" is pressed\n  do empty the cart, then stop',
    ],
    [
      "a word of a do line under success",
      'resource Items\n\nwhen "A" is pressed\n  run save\n\naction save\n  success\n    do reload Items',
    ],
    [
      "an input entry",
      'state\n  email: text\n\nwhen "A" is pressed\n  run save\n\naction save\n  input\n    email',
    ],
    [
      "an output entry",
      'state\n  token: text\n\nwhen "A" is pressed\n  run save\n\naction save\n  output\n    token',
    ],
    [
      "the type of a state value",
      'resource Items\n\nstate\n  selected: list of Items\n\nshow selected in "A"',
    ],
    ["the type of a shared value", "resource Items\n\nshared Cart\n  picked: optional Items"],
    ["a shared value that nothing names", "shared Filter\n  keyword: text"],
  ])("counts %s as a use", (_name, body) => {
    const source = `${body}\n\nresource Spare`;
    expect(unusedOf(source)).toEqual([
      {
        code: "vsp.resource.unused",
        severity: "warning",
        line: 2 + source.split("\n").length,
        column: 10,
        length: "Spare".length,
      },
    ]);
  });

  it.each([
    [
      "a position show, which names an element text",
      'resource Messages\n\nshow "Latest" when "Messages" is not at the end',
      "vsp.resource.unused",
      3,
      10,
      "Messages",
    ],
    [
      "a do line, for an action",
      'when "A" is pressed\n  do save the form\n\naction save',
      "vsp.action.unused",
      6,
      8,
      "save",
    ],
    [
      "a name that is only part of a word",
      'state\n  cart: number\n\nwhen "A" is pressed\n  do draw a cartoon',
      "vsp.state.unused",
      4,
      3,
      "cart",
    ],
    [
      "a when label or an open target",
      'state\n  goal: number\n\nwhen "goal" is pressed\n  open "goal"',
      "vsp.state.unused",
      4,
      3,
      "goal",
    ],
    [
      "the sample text of a show",
      'state\n  goal: number\n  other: text\n\nshow other in "goal"',
      "vsp.state.unused",
      4,
      3,
      "goal",
    ],
    [
      "a word in another case",
      'state\n  goal: number\n\nwhen "A" is pressed\n  do reach the Goal',
      "vsp.state.unused",
      4,
      3,
      "goal",
    ],
    [
      "a form field and its label",
      'state\n  goal: number\n\nform F @save\n  field goal\n    label "goal"\n\naction save',
      "vsp.state.unused",
      4,
      3,
      "goal",
    ],
  ])("does not count %s as a use", (_name, body, code, line, column, name) => {
    expect(unusedOf(body)).toEqual([
      { code, severity: "warning", line, column, length: name.length },
    ]);
  });

  it.each([
    ["a state value named like its own type", "state\n  date: date", [["date", 4]]],
    [
      "state values named like type words",
      "state\n  text: text\n  due: date",
      [
        ["text", 4],
        ["due", 5],
      ],
    ],
  ] as const)("warns about %s", (_name, body, names) => {
    expect(unusedOf(body)).toEqual(
      names.map(([name, line]) => ({
        code: "vsp.state.unused",
        severity: "warning",
        line,
        column: 3,
        length: name.length,
      })),
    );
  });

  it.each([
    [
      "a misspelled step",
      'state\n  goal: number\n\nwhen "A" is pressed\n  updte goal',
      "vsp.step.unknown",
    ],
    ["a show without in", 'state\n  goal: number\n\nshow goal "350"', "vsp.show.syntax"],
    ["an action annotation without @", "form F save\n\naction save", "vsp.form.syntax"],
    ["an invalid state value name", "state\n  total price: number", "vsp.state.property"],
    [
      "an invalid resource name",
      'resource My_Data\n\nwhen "A" is pressed\n  invalidate My_Data',
      "vsp.resource.name",
    ],
    ["an invalid action name", "action Save", "vsp.action.name"],
  ])("warns about nothing in a document with %s", (_name, body, code) => {
    expect(diagnose(body).map((diagnostic) => diagnostic.code)).toContain(code);
    expect(unusedOf(body)).toEqual([]);
  });
});
