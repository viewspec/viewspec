import { spawn, type ChildProcess } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createProtocolConnection,
  StreamMessageReader,
  StreamMessageWriter,
  type ClientCapabilities,
  type CodeAction,
  type CompletionItem,
  type Diagnostic,
  type Hover,
  type InitializeResult,
  type Position,
  type ProtocolConnection,
  type PublishDiagnosticsParams,
  type TextEdit,
} from "vscode-languageserver/node";

const cliPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const examples = fileURLToPath(new URL("../../../examples/", import.meta.url));

const editor: ClientCapabilities = {
  textDocument: { completion: { completionItem: { snippetSupport: true } } },
  workspace: { workspaceEdit: { resourceOperations: ["create"] } },
};

/** An editor that has documents open and talks to `viewspec lsp`. */
class Editor {
  readonly directory = realpathSync(mkdtempSync(join(tmpdir(), "viewspec-lsp-")));
  readonly #process: ChildProcess;
  readonly #connection: ProtocolConnection;
  readonly #versions = new Map<string, number>();
  readonly #diagnostics = new Map<string, Diagnostic[]>();

  constructor(args: string[] = []) {
    const child = spawn(process.execPath, [cliPath, "lsp", ...args], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    this.#process = child;
    this.#connection = createProtocolConnection(
      new StreamMessageReader(child.stdout),
      new StreamMessageWriter(child.stdin),
    );
    this.#connection.onNotification(
      "textDocument/publishDiagnostics",
      ({ uri, diagnostics }: PublishDiagnosticsParams) => {
        this.#diagnostics.set(uri, diagnostics);
      },
    );
    this.#connection.listen();
  }

  async start(capabilities: ClientCapabilities): Promise<InitializeResult> {
    const result = await this.#connection.sendRequest<InitializeResult>("initialize", {
      processId: process.pid,
      rootUri: null,
      capabilities,
    });
    await this.#connection.sendNotification("initialized", {});
    return result;
  }

  /** Resolves with the registrations of the next `client/registerCapability` request. */
  nextRegistration(): Promise<unknown> {
    return new Promise((resolve) => {
      this.#connection.onRequest(
        "client/registerCapability",
        ({ registrations }: { registrations: unknown }) => {
          resolve(registrations);
          return null;
        },
      );
    });
  }

  /** Ends the session the way editors do and returns the exit code of the server. */
  async stop(): Promise<number | null> {
    const exit = new Promise<number | null>((resolve) => {
      this.#process.once("exit", resolve);
    });
    await this.#connection.sendRequest("shutdown");
    await this.#connection.sendNotification("exit");
    const code = await exit;
    this.#connection.dispose();
    rmSync(this.directory, { recursive: true, force: true });
    return code;
  }

  uri(path: string): string {
    return path.includes(":") ? path : pathToFileURL(join(this.directory, path)).href;
  }

  save(path: string, text: string): void {
    mkdirSync(dirname(join(this.directory, path)), { recursive: true });
    writeFileSync(join(this.directory, path), text);
  }

  async open(path: string, text: string): Promise<void> {
    const uri = this.uri(path);
    const version = (this.#versions.get(uri) ?? 0) + 1;
    this.#versions.set(uri, version);
    if (version === 1) {
      const languageId = path.endsWith(".vsp") ? "viewspec" : "viewlayout";
      await this.#connection.sendNotification("textDocument/didOpen", {
        textDocument: { uri, languageId, version, text },
      });
    } else {
      await this.#connection.sendNotification("textDocument/didChange", {
        textDocument: { uri, version },
        contentChanges: [{ text }],
      });
    }
  }

  async close(path: string): Promise<void> {
    this.#versions.delete(this.uri(path));
    await this.#connection.sendNotification("textDocument/didClose", {
      textDocument: { uri: this.uri(path) },
    });
  }

  /** Sends a notification that says files changed on disk. */
  async reportFileChange(path: string, type: 1 | 2 | 3 = 2): Promise<void> {
    await this.#connection.sendNotification("workspace/didChangeWatchedFiles", {
      changes: [{ uri: this.uri(path), type }],
    });
  }

  /** Asks about a document; the answer comes after the diagnostics of earlier changes. */
  request<T>(method: string, path: string, params: object = {}): Promise<T> {
    return this.#connection.sendRequest<T>(`textDocument/${method}`, {
      textDocument: { uri: this.uri(path) },
      ...params,
    });
  }

  async diagnose(path: string): Promise<Diagnostic[]> {
    await this.request("hover", path, { position: { line: 0, character: 0 } });
    return this.#diagnostics.get(this.uri(path)) ?? [];
  }

  /** Lists the completions at the `|` of the text. */
  async complete(path: string, marked: string): Promise<CompletionItem[]> {
    const { text, position } = readCursor(marked);
    await this.open(path, text);
    return this.request<CompletionItem[]>("completion", path, { position });
  }

  async labels(path: string, marked: string): Promise<string[]> {
    return (await this.complete(path, marked)).map(({ label }) => label);
  }

  /** Accepts one completion and returns the text, with every tab stop at its first value. */
  async accept(path: string, marked: string, label: string): Promise<string> {
    const items = await this.complete(path, marked);
    const item = items.find((candidate) => candidate.label === label);
    if (item?.textEdit === undefined || !("range" in item.textEdit)) {
      throw new Error(`No completion ${label} in ${items.map((other) => other.label).join(", ")}`);
    }
    return applyEdit(readCursor(marked).text, item.textEdit);
  }

  async fixes(path: string, text: string, only?: string[]): Promise<CodeAction[]> {
    await this.open(path, text);
    const diagnostics = await this.diagnose(path);
    return this.request<CodeAction[]>("codeAction", path, {
      range: {
        start: { line: 0, character: 0 },
        end: { line: text.split("\n").length, character: 0 },
      },
      context: { diagnostics, ...(only === undefined ? {} : { only }) },
    });
  }
}

function readCursor(marked: string): { text: string; position: Position } {
  const offset = marked.indexOf("|");
  const before = marked.slice(0, offset).split("\n");
  return {
    text: marked.slice(0, offset) + marked.slice(offset + 1),
    position: { line: before.length - 1, character: before.at(-1)?.length ?? 0 },
  };
}

function applyEdit(text: string, { range, newText }: TextEdit): string {
  const lines = text.split("\n");
  const offset = ({ line, character }: Position): number =>
    lines.slice(0, line).reduce((sum, item) => sum + item.length + 1, 0) + character;
  return text.slice(0, offset(range.start)) + newText + text.slice(offset(range.end));
}

const layout = `screen "Login"

View
  Form
    Input "Email"
    Input "Password"
    Button "Sign in"
  Link "Create account"
  Section "Help"
    Text "Write to us"
  Overlay "Terms"
    Text "The terms"
`;

const spec = `screen "Login"

form LoginForm @login
  field email
    label "Email"
  field password
    label "Password"
    type password

resource Sessions

action login
  input
    email
  output
    accessToken
  success
    invalidate Sessions
`;

let client: Editor;

beforeAll(async () => {
  client = new Editor();
  await client.start(editor);
  client.save("login.vl", layout);
  client.save("other.vl", layout);
});

afterAll(async () => {
  await client.stop();
});

describe("viewspec lsp", () => {
  it("ends with its editor and accepts the --stdio option editors add", async () => {
    const other = new Editor(["--stdio"]);
    const { capabilities } = await other.start({});
    expect(capabilities).toMatchObject({
      completionProvider: { triggerCharacters: [" ", '"', "@", "="] },
      codeActionProvider: { codeActionKinds: ["quickfix", "refactor"] },
      hoverProvider: true,
      documentFormattingProvider: true,
    });
    expect(await other.stop()).toBe(0);
  });

  it("reports its name and the version of the CLI package to the editor", async () => {
    const other = new Editor();
    const { serverInfo } = await other.start({});
    const { version } = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ) as { version: string };
    expect(serverInfo).toEqual({ name: "viewspec", version });
    await other.stop();
  });

  it("asks the editor to report changed layout files", async () => {
    const other = new Editor();
    const registration = other.nextRegistration();
    await other.start({ workspace: { didChangeWatchedFiles: { dynamicRegistration: true } } });
    expect(await registration).toMatchObject([
      {
        method: "workspace/didChangeWatchedFiles",
        registerOptions: { watchers: [{ globPattern: "**/*.vl" }] },
      },
    ]);
    await other.stop();
  });

  it("keeps running when the editor refuses to report changed files", async () => {
    const other = new Editor();
    await other.start({ workspace: { didChangeWatchedFiles: { dynamicRegistration: true } } });
    await other.open("a.vl", 'screen "A"\n\nView\n  Buton "Save"\n');
    expect(await other.diagnose("a.vl")).toHaveLength(1);
    expect(await other.stop()).toBe(0);
  });
});

describe("completion in a layout", () => {
  const complete = (marked: string): Promise<string[]> => client.labels("draft.vl", marked);
  const view = 'screen "A"\n\nView\n';

  it("offers whole documents in an empty file", async () => {
    expect(await complete("|")).toEqual([
      "screen: blank",
      "screen: form",
      "screen: list",
      "screen: dialog",
      "screen",
      "summary",
      "View",
    ]);
    expect(await client.accept("sign-up.vl", "scr|", "screen: blank")).toContain(
      'screen "Sign Up"\n\nView\n',
    );
  });

  it("offers only the top-level lines that are missing", async () => {
    expect(await complete('screen "A"\n\n|')).toEqual(["summary", "View"]);
  });

  it("offers the elements that fit in the parent", async () => {
    const inView = await complete(`${view}  |`);
    expect(inView).toContain("Stack");
    expect(inView).not.toContain("Row");
    expect(inView).not.toContain("View");
    expect(await complete(`${view}  Table "People"\n    |`)).toEqual(["Row"]);
    expect(await complete(`${view}  Divider\n    |`)).toEqual([]);
  });

  it("follows the indentation of the cursor, not of the line above", async () => {
    const text = `${view}  Table "People"\n    Row\n      Text "Ada"\n`;
    expect(await complete(`${text}      |`)).toContain("Badge");
    expect(await complete(`${text}    |`)).toEqual(["Row"]);
    expect(await complete(`${text}  |`)).toContain("Stack");
  });

  it("offers directions, attributes, and values in order", async () => {
    expect(await complete(`${view}  Stack |`)).toEqual(["column", "row"]);
    const afterDirection = await complete(`${view}  Stack row |`);
    expect(afterDirection).toContain("gap=");
    expect(afterDirection).toContain("center");
    expect(afterDirection).not.toContain("row");
    expect(await complete(`${view}  Stack row gap=|`)).toContain("md");
    expect(await complete(`${view}  Input |`)).toEqual(['"…"']);
    expect(await complete(`${view}  Input "Email" |`)).toContain("placeholder=");
    expect(await complete(`${view}  Input "Email" gap=|`)).toEqual([]);
  });

  it("offers label=hidden after a Text", async () => {
    expect(await complete(`${view}  Text "A" |`)).toContain("label=");
    expect(await client.accept("draft.vl", `${view}  Text "A" |`, "label=")).toBe(
      `${view}  Text "A" label=\${1|hidden|}`,
    );
  });

  it("leaves out attributes that are already there or cannot be combined", async () => {
    const labels = await complete(`${view}  Stack row center gap=md |`);
    expect(labels).not.toContain("gap=");
    expect(labels).not.toContain("center");
    expect(labels).not.toContain("start");
    expect(await complete(`${view}  Input "gap= width=" |`)).toContain("width=");
  });

  it("replaces the whole word and keeps the rest of the line", async () => {
    const accept = (line: string, label: string): Promise<string> =>
      client
        .accept("draft.vl", `${view}  ${line}\n`, label)
        .then((text) => text.slice(view.length + 2, -1));
    expect(await accept('Inp|t "Email" width=full', "Input")).toBe('Input "Email" width=full');
    expect(await accept("St|ck row", "Stack")).toBe("Stack row");
    expect(await accept("Stack row gap=|md center", "lg")).toBe("Stack row gap=lg center");
    expect(await accept('Input "Email" wi|th=full', "width=")).toBe('Input "Email" width=full');
  });

  it("offers nothing that would repeat or misplace what follows", async () => {
    expect(await complete(`${view}  Stack row | gap=md`)).not.toContain("gap=");
    expect(await complete(`${view}  Stack | row`)).toEqual([]);
    expect(await complete(`${view}  Input | "Email"`)).toEqual([]);
    expect(await complete(`${view}  Input "Email"|`)).toEqual([]);
    expect(await complete(`${view}  Text "C:\\\\" |`)).toContain("size=");
  });

  it("stays silent inside visible text", async () => {
    expect(await complete(`${view}  Text "Welcome |"`)).toEqual([]);
    expect(await complete(`${view}  Text "Say \\"hi\\" |"`)).toEqual([]);
  });

  it("explains every suggestion", async () => {
    const items = await client.complete("draft.vl", `${view}  |`);
    expect(items.filter(({ documentation }) => documentation === undefined)).toEqual([]);
  });

  it("replaces the word before the cursor and marks what to fill in", async () => {
    expect(await client.accept("draft.vl", `${view}  Inp|`, "Input")).toBe(`${view}  Input "$1"`);
    expect(await client.accept("draft.vl", `${view}  Stack row ga|`, "gap=")).toBe(
      `${view}  Stack row gap=\${1|none,sm,md,lg|}`,
    );
  });
});

describe("completion in a spec", () => {
  const complete = (marked: string): Promise<string[]> => client.labels("login.vsp", marked);
  const start = 'screen "Login"\n\n';

  it("offers a draft for the layout with the same name in an empty file", async () => {
    expect((await complete("|"))[0]).toBe("screen: draft from login.vl");
    const draft = await client.accept("login.vsp", "|", "screen: draft from login.vl");
    await client.open("login.vsp", draft);
    expect(await client.diagnose("login.vsp")).toEqual([]);
    expect(draft).toContain("form LoginForm @signIn");
    expect(draft).not.toMatch(/^uses\b/m);
    expect(await client.labels("nothing.vsp", "|")).not.toContain("screen: draft from nothing.vl");
  });

  it("offers a draft for the only layout, which has a second name", async () => {
    client.save("draft-only/keys.mobile.vl", layout);
    expect((await client.labels("draft-only/keys.vsp", "|"))[0]).toBe(
      "screen: draft from keys.mobile.vl",
    );
  });

  it.each([
    [
      "the layout with the same name",
      "screens/api-keys.vsp",
      "screens/api-keys.vl",
      "API keys",
      "|",
      "API keys",
    ],
    [
      "its only layout, which has a second name",
      "mobile-only/keys.vsp",
      "mobile-only/keys.mobile.vl",
      "API keys",
      "|",
      "API keys",
    ],
    [
      "a layout whose name has a quote",
      "screens/greeting.vsp",
      "screens/greeting.vl",
      'Say \\"hi\\"',
      "|",
      'Say \\\\"hi\\\\"',
    ],
  ])("names the screen after %s", async (_, path, layoutPath, written, marked, expected) => {
    client.save(layoutPath, `screen "${written}"\n\nView\n  Text "Keys"\n`);
    expect(await client.accept(path, marked, "screen")).toBe(
      marked.replace("|", `screen "\${1:${expected}}"`),
    );
  });

  it("does not offer uses in a new document or between its lines", async () => {
    expect(await client.labels("nothing.vsp", "|")).not.toContain("uses");
    expect(await complete('screen "Login"\n\n|')).not.toContain("uses");
    expect(await complete('screen "Login"\n\n|\n\nresource Sessions\n')).not.toContain("uses");
  });

  it("offers the labels of the layout where a label belongs", async () => {
    const form = `${start}form LoginForm @login\n  field email\n    label `;
    expect(await complete(`${form}"|"`)).toEqual(["Email", "Password"]);
    expect(await complete(`${form}|`)).toEqual(['"Email"', '"Password"']);
    expect(await client.accept("login.vsp", `${form}"Em|ial"`, "Email")).toBe(`${form}"Email"`);
    const labels = await complete(`${start}when "|"`);
    expect(labels).toEqual(expect.arrayContaining(["Sign in", "Create account", "Help"]));
    expect(await complete(`${start}when Link "|"`)).toEqual(["Create account"]);
    const step = `${start}when "Help" is pressed\n  `;
    expect(await complete(`${step}open "|"`)).toEqual(["Help", "Terms"]);
    expect(await complete(`${step}move to "|"`)).toContain("Write to us");
    expect(await complete(`${step}do move to "|"`)).toContain("Write to us");
  });

  it("replaces the whole word or string and keeps the rest of the line", async () => {
    client.save("quoted.vl", 'screen "A"\n\nView\n  Button "Say \\"hi\\""\n');
    const quoted = 'screen "A"\n\n';
    expect(await client.accept("quoted.vsp", `${quoted}when "Say \\"h|"`, 'Say "hi"')).toBe(
      `${quoted}when "Say \\"hi\\""`,
    );
    const field = `${start}form LoginForm @login\n  field email\n    type `;
    expect(await client.accept("login.vsp", `${field}pass|word`, "password")).toBe(
      `${field}password`,
    );
    expect(await client.accept("login.vsp", `${start}wh| "Help" is pressed`, "when")).toBe(
      `${start}when "Help" is pressed`,
    );
    const elementsOnly = await complete(`${start}when | "Help" is pressed`);
    expect(elementsOnly).toContain("Section");
    expect(elementsOnly).not.toContain('"Help"');
    expect(await complete(`${spec}\nwhen "Help"|`)).toEqual([]);
    expect(await complete(`${spec}\nwhen "Help" | is pressed`)).toEqual([]);
  });

  it("offers one action for a form", async () => {
    expect(await complete(`${spec}\nform OtherForm |`)).toEqual(["@login"]);
    expect(await complete(`${spec}\nform OtherForm @l|`)).toEqual(["@login"]);
    expect(await complete(`${spec}\nform OtherForm @login |`)).toEqual([]);
  });

  it("leads through a when line and its steps", async () => {
    const interactions = await complete(`${start}when "Help" |`);
    expect(interactions).toContain("is pressed");
    expect(interactions).toContain("changes");
    expect(await complete(`${start}when "Help" is |`)).toContain("pressed");
    expect(await complete(`${start}when "Help" or |`)).toContain('"Sign in"');
    expect(await complete(`${start}when "Help" is pointed at or |`)).toEqual([
      "pressed",
      "focused",
    ]);
    expect(await complete(`${start}when "Help" is secondary-pressed or |`)).toEqual([
      "long-pressed",
    ]);
    expect(await complete(`${start}when "Help" is pressed\n  |`)).toEqual([
      "update",
      "run",
      "persist",
      "invalidate",
      "transition",
      "open",
      "close",
      "toggle",
      "do",
    ]);
    const values = `${spec}\nstate\n  goal: number\n\nwhen "Help" is pressed\n  `;
    expect(await complete(`${values}update |`)).toEqual(["goal"]);
    expect(await complete(`${values}run |`)).toEqual(["login"]);
  });

  it("writes a do step followed by a place for its words", async () => {
    const items = await client.complete("login.vsp", `${start}when "Help" is pressed\n  |`);
    expect(items.find(({ label }) => label === "do")?.textEdit).toMatchObject({
      newText: "do $1",
    });
  });

  it("writes a disable line with its text, value, and condition", async () => {
    const items = await client.complete("login.vsp", `${start}|`);
    expect(items.find(({ label }) => label === "disable")?.textEdit).toMatchObject({
      newText: expect.stringMatching(/^disable ".*" when .+ is /),
    });
  });

  it("leads through a show line and a type", async () => {
    const text = `${spec}\nstate\n  goal: number\n\nshow `;
    expect(await complete(`${text}|`)).toEqual(
      expect.arrayContaining(["goal", "Sessions", "each item in", '"Write to us"']),
    );
    expect(await complete(`${text}goal |`)).toEqual(["in"]);
    expect(await complete(`${text}goal in |`)).toContain('"Write to us"');
    expect(await complete(`${text}"Write to us" |`)).toEqual(["when"]);
    expect(await complete(`${text}"Write to us" when Sessions |`)).toContain("is empty");
    expect(await complete(`${text}"Write to us" when Sessions is n|`)).toEqual([
      "empty",
      "not empty",
      "true",
      "false",
    ]);
    expect(await complete(`${text}"Write to us" when |`)).toEqual(
      expect.arrayContaining(["goal", '"Write to us"']),
    );
    expect(await complete(`${text}"Write to us" when "Write to us" |`)).toEqual([
      "is at the end",
      "is not at the end",
      "is at the start",
      "is not at the start",
    ]);
    expect(await complete(`${text}"Write to us" when "Write to us" is not |`)).toEqual([
      "at the end",
      "at the start",
    ]);
    expect(await complete(`${text}each item in |`)).toEqual(["goal", "Sessions"]);
    expect(await complete(`${text}each item in Sessions |`)).toEqual(["like the samples in"]);
    expect(await complete(`${spec}\nstate\n  goal: |`)).toEqual([
      "text",
      "number",
      "boolean",
      "date",
      "optional",
      "list of",
      "Sessions",
    ]);
    expect(await complete(`${spec}\nstate\n  goal: list of |`)).toEqual([
      "text",
      "number",
      "boolean",
      "date",
      "Sessions",
    ]);
  });

  it("leads through a when line about the screen or a value", async () => {
    const declared = `${spec}\nstate\n  goal: number\n\nshared Cart\n  picked: text\n\n`;
    const text = `${declared}when `;
    const screens = ["the screen opens", "the screen closes"];
    const names = ["goal", "picked", "Sessions"];
    expect(await complete(`${text}|`)).toEqual(
      expect.arrayContaining([...screens, ...names, '"Sign in"', "Section"]),
    );
    expect(await client.complete("login.vsp", `${text}|`)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "goal", detail: "State" }),
        expect.objectContaining({ label: "Sessions", detail: "Resource" }),
      ]),
    );
    expect(await client.accept("login.vsp", `${text}|`, "the screen opens")).toBe(
      `${text}the screen opens`,
    );
    expect((await complete(`${text}the |`)).toSorted()).toEqual(["screen closes", "screen opens"]);
    expect((await complete(`${text}the screen |`)).toSorted()).toEqual(["closes", "opens"]);
    const conditions = ["empty", "not empty", "true", "false"];
    for (const name of names) {
      expect((await complete(`${text}${name} |`)).toSorted()).toEqual(
        conditions.map((condition) => `becomes ${condition}`).toSorted(),
      );
    }
    expect((await complete(`${text}goal becomes |`)).toSorted()).toEqual(conditions.toSorted());
    expect(await complete(`${text}goal becomes not |`)).toEqual(["empty"]);
    expect(await complete(`${text}goal  |`)).toHaveLength(conditions.length);
    for (const element of [`${text}Link |`, `${text}"Help" |`]) {
      const labels = await complete(element);
      for (const subject of [...screens, ...names]) {
        expect(labels).not.toContain(subject);
      }
    }
    expect(await complete(`${text}Link |`)).toEqual(['"Create account"']);
    expect(await complete(`${text}"Help" |`)).toContain("is pressed");
    const unpaired = 'screen "Login"\n\nstate\n  goal: number\n\nwhen |';
    expect(await client.labels("nothing.vsp", unpaired)).toEqual(
      expect.arrayContaining([...screens, "goal"]),
    );
  });

  it("offers only the texts that a disable line may name", async () => {
    client.save(
      "disable/controls.vl",
      `screen "Controls"

View
  Button "Send"
  Link "Skip"
  Checkbox "Agree"
  Select "Fruit"
    Option "Apple"
  Tabs
    Tab "Overview"
      Text "Summary"
  Section "Help"
    Text "Write to us"
  Overlay "Terms"
    Text "The terms"
`,
    );
    const text = 'screen "Controls"\n\ndisable ';
    const names = ["Send", "Skip", "Agree", "Fruit", "Apple", "Overview"];
    expect(await client.labels("disable/controls.vsp", `${text}|`)).toEqual(
      names.map((name) => `"${name}"`),
    );
    expect(await client.labels("disable/controls.vsp", `${text}"|"`)).toEqual(names);
    expect(await client.labels("disable/controls.vsp", `${text}"Send" when "|"`)).toEqual([]);
  });

  it("leads through a disable line after its text", async () => {
    const declared = `${spec}\nstate\n  goal: number\n\nshared Cart\n  picked: text\n\n`;
    const text = `${declared}disable "Sign in" `;
    expect(await complete(`${text}|`)).toEqual(["when"]);
    expect((await complete(`${text}when |`)).toSorted()).toEqual(["Sessions", "goal", "picked"]);
    const conditions = ["is empty", "is false", "is not empty", "is true"];
    expect((await complete(`${text}when goal |`)).toSorted()).toEqual(conditions);
    const rests = ["empty", "false", "not empty", "true"];
    expect((await complete(`${text}when goal is n|`)).toSorted()).toEqual(rests);
    expect((await complete(`${text}when  goal  is  |`)).toSorted()).toEqual(rests);
    expect(await complete(`${text}when goal is not |`)).toEqual(["empty"]);
    expect(await complete(`${text}when "Sign in" |`)).toEqual([]);
  });

  it("offers the changes of a value that is named like an element", async () => {
    client.save("photos.vl", 'screen "Photos"\n\nView\n  Image "Cover"\n  Link "More"\n');
    const text = 'screen "Photos"\n\nresource Image\n\nwhen ';
    const changes = ["empty", "not empty", "true", "false"].map(
      (condition) => `becomes ${condition}`,
    );
    expect((await client.labels("photos.vsp", `${text}Image |`)).toSorted()).toEqual(
      ['"Cover"', ...changes].toSorted(),
    );
    expect((await client.labels("photos.vsp", `${text}Image becomes |`)).toSorted()).toEqual([
      "empty",
      "false",
      "not empty",
      "true",
    ]);
    expect(await client.labels("photos.vsp", `${text}Image becomes not |`)).toEqual(["empty"]);
    expect(await client.labels("photos.vsp", `${text}Link |`)).toEqual(['"More"']);
  });

  it("offers the labels after several typed words that follow an element", async () => {
    client.save("links.vl", 'screen "Links"\n\nView\n  Link "More"\n');
    const text = 'screen "Links"\n\nwhen Link See Mo|';
    expect(await client.labels("links.vsp", text)).toEqual(['"More"']);
  });

  it("completes a when line written with extra spaces", async () => {
    const text = `${spec}\nstate\n  done: boolean\n\nwhen `;
    expect((await complete(`${text}the  |`)).toSorted()).toEqual(["screen closes", "screen opens"]);
    expect((await complete(`${text}done becomes  |`)).toSorted()).toEqual([
      "empty",
      "false",
      "not empty",
      "true",
    ]);
  });

  it("offers names that the document declares", async () => {
    expect(await complete(`${spec}\nform OtherForm @|`)).toEqual(["@login"]);
    expect(await complete(`${spec}    invalidate |`)).toEqual(["Sessions"]);
    expect(await complete(`${spec}    persist |`)).toEqual(["accessToken"]);
    expect(await complete(spec.replace("    email\n", "    |\n"))).toEqual(["email", "password"]);
    expect(
      await complete(
        spec.replace("    type password\n", "    type password\n    validation\n      match |\n"),
      ),
    ).toEqual(["email"]);
  });

  it("offers the keywords that fit in the parent", async () => {
    expect(await complete(`${start}form LoginForm @login\n  |`)).toEqual(["field"]);
    expect(await complete(`${start}action a\n  |`)).toEqual([
      "input",
      "output",
      "success",
      "exception",
    ]);
    expect(await complete(`${start}action a\n  exception\n    network\n      |`)).toEqual([
      "message",
    ]);
    const types = await complete(`${start}form F @a\n  field a\n    type |`);
    expect(types.toSorted()).toEqual(["date", "datetime", "file", "number", "password"]);
  });
});

describe("completion while writing the examples", () => {
  const files = readdirSync(examples, { recursive: true, encoding: "utf8" }).filter((file) =>
    /\.(?:vl|vsp)$/.test(file),
  );

  beforeAll(() => {
    for (const file of files) {
      client.save(`examples/${file}`, readFileSync(join(examples, file), "utf8"));
    }
  });

  it("offers the first word of every line", async () => {
    const missing: string[] = [];
    const namesOnly =
      /^(?:[a-z]\w*: |[a-z]\w*$|(?:apply|ask|copy|download|empty|let|load|mark|move|scroll|send) )/;
    for (const file of files) {
      const lines = readFileSync(join(examples, file), "utf8").split("\n");
      for (const [index, line] of lines.entries()) {
        const [word = ""] = line.trim().split(" ");
        const isName = file.endsWith(".vsp") && namesOnly.test(line.trim());
        if (word === "" || isName) {
          continue;
        }
        const indent = line.slice(0, line.search(/\S/));
        const marked = [...lines.slice(0, index), `${indent}\u0000`].join("\n");
        const labels = await client.labels(
          `examples/${file}`,
          marked.replaceAll("|", "/").replace("\u0000", "|"),
        );
        if (!labels.includes(word)) {
          missing.push(`${file}:${index + 1} ${word}`);
        }
      }
      await client.close(`examples/${file}`);
    }
    expect(missing).toEqual([]);
  }, 30_000);

  it("reports no problems in them", async () => {
    const reported: string[] = [];
    for (const file of files) {
      await client.open(`examples/${file}`, readFileSync(join(examples, file), "utf8"));
      const diagnostics = await client.diagnose(`examples/${file}`);
      const errors = diagnostics.filter(({ severity }) => severity === 1);
      reported.push(...errors.map(({ message }) => `${file}: ${message}`));
      await client.close(`examples/${file}`);
    }
    expect(reported).toEqual([]);
  }, 30_000);
});

describe("diagnostics", () => {
  it("marks the exact place of a mistake", async () => {
    await client.open("wrong.vl", 'screen "A"\n\nView\n  Buton "Save"\n');
    expect(await client.diagnose("wrong.vl")).toMatchObject([
      {
        range: { start: { line: 3, character: 2 }, end: { line: 3, character: 7 } },
        severity: 1,
        code: "vl.keyword.unknown",
        source: "viewspec",
      },
    ]);
    await client.close("wrong.vl");
  });

  it("checks a spec again when its layout changes in the editor or on disk", async () => {
    client.save("pair.vl", layout);
    await client.open(
      "pair.vsp",
      'screen "Login"\n\nwhen "Help", "Sign in", or "Create account" is pressed\n  open "Terms"\n',
    );
    expect(await client.diagnose("pair.vsp")).toEqual([]);

    await client.open("pair.vl", layout.replace("Help", "Support"));
    expect(await client.diagnose("pair.vsp")).toHaveLength(1);

    await client.close("pair.vl");
    expect(await client.diagnose("pair.vsp")).toEqual([]);

    client.save("pair.vl", layout.replace("Help", "Support"));
    await client.reportFileChange("pair.vl");
    expect(await client.diagnose("pair.vsp")).toHaveLength(1);
  });

  it("reports a layout that does not exist, but not in an unsaved document", async () => {
    const text = 'screen "A"\n';
    await client.open("missing.vsp", text);
    expect(await client.diagnose("missing.vsp")).toMatchObject([{ code: "vsp.layout.missing" }]);
    await client.open("untitled:Untitled-1.vsp", text);
    expect(await client.diagnose("untitled:Untitled-1.vsp")).toEqual([]);
  });

  it("reads an open layout through a link and ignores what is not a file", async () => {
    client.save("real/linked.vl", layout);
    symlinkSync(join(client.directory, "real"), join(client.directory, "link"));
    await client.open("real/linked.vl", layout.replace("Help", "Support"));
    const text =
      'screen "Login"\n\nwhen "Help", "Sign in", or "Create account" is pressed\n  open "Terms"\n';
    await client.open("link/linked.vsp", text);
    expect(await client.diagnose("link/linked.vsp")).toMatchObject([
      { code: "vsp.when.unmatchedLabel" },
    ]);

    client.save("folder/folder.vl/inner.txt", "");
    await client.open("folder/folder.vsp", 'screen "A"\n');
    expect(await client.diagnose("folder/folder.vsp")).toMatchObject([
      { code: "vsp.layout.missing" },
    ]);
  });

  it("clears the problems of a closed document", async () => {
    await client.open("closed.vl", "nothing");
    expect(await client.diagnose("closed.vl")).not.toEqual([]);
    await client.close("closed.vl");
    expect(await client.diagnose("closed.vl")).toEqual([]);
  });
});

describe("completion around in", () => {
  const desktop = `screen "Orders"

View
  Button "Cancel"
  Button "Close"
  Section "Help"
    Link "Cancel"
  Section "Notes"
    Text "Cancel"
  Tabs
    Tab "History"
      Button "Cancel"
  List "Recent"
    Button "Cancel"
  Table "Past orders"
    Row
      Button "Cancel"
  Overlay "Delete order"
    Button "Cancel"
  Overlay "Edit order"
    Button "Cancel"
    Button "Close"
  Overlay "Terms"
    Text "The terms"
`;
  const mobile = `screen "Orders"

View
  Section "Mobile menu"
    Button "Cancel"
  Overlay "Delete order"
    Button "Cancel"
`;
  const start = 'screen "Orders"\n\nstate\n  isSaving: boolean\n\n';
  const interactive = [
    "Delete order",
    "Edit order",
    "Help",
    "History",
    "Mobile menu",
    "Notes",
    "Past orders",
    "Recent",
  ];
  const buttons = interactive.filter((area) => area !== "Help" && area !== "Notes");
  const disabled = interactive.filter((area) => area !== "Notes");

  const labels = (marked: string): Promise<string[]> =>
    client.labels("areas/orders.vsp", `${start}${marked}`);
  const sorted = async (marked: string): Promise<string[]> => (await labels(marked)).toSorted();
  const quoted = (areas: string[]): string[] => areas.map((area) => `"${area}"`);

  beforeAll(() => {
    client.save("areas/orders.vl", desktop);
    client.save("areas/orders.mobile.vl", mobile);
  });

  it.each(['when "Cancel" ', 'when Button "Cancel" ', 'when "Cancel" or "Close" '])(
    "offers in next to the interactions after %s",
    async (line) => {
      expect(await labels(`${line}|`)).toEqual(expect.arrayContaining(["in", "is pressed"]));
    },
  );

  it("writes in over its half-typed word", async () => {
    expect(await client.accept("areas/orders.vsp", `${start}when "Cancel" i|`, "in")).toBe(
      `${start}when "Cancel" in`,
    );
  });

  it("offers in and when after the text of a disable line", async () => {
    expect(await sorted('disable "Cancel" |')).toEqual(["in", "when"]);
  });

  it.each([
    ["a text", 'when "Cancel" in ', interactive],
    ["the Button with a text", 'when Button "Cancel" in ', buttons],
    ["every text of a list", 'when "Cancel" or "Close" in ', ["Edit order"]],
    ["a text that can be disabled", 'disable "Cancel" in ', disabled],
  ])("offers only the areas that contain %s, from every layout once", async (_, line, areas) => {
    expect(await sorted(`${line}|`)).toEqual(quoted(areas));
    expect(await sorted(`${line}"|"`)).toEqual(areas);
  });

  it("offers an area that has each text of a list in a different layout", async () => {
    const view = (button: string) =>
      `screen "Orders"\n\nView\n  Section "Actions"\n    Button "${button}"\n`;
    client.save("split/orders.vl", view("Save"));
    client.save("split/orders.mobile.vl", view("Share"));
    expect(
      await client.labels("split/orders.vsp", 'screen "Orders"\n\nwhen "Save" or "Share" in |'),
    ).toEqual(['"Actions"']);
  });

  it("offers the interactions, without in, after the area of a when line", async () => {
    const offered = await labels('when "Cancel" in "Delete order" |');
    expect(offered).toEqual(expect.arrayContaining(["is pressed", "changes"]));
    expect(offered).not.toContain("in");
    expect(await labels('when "Cancel" in "Delete order" is |')).toContain("pressed");
  });

  it("does not offer in once the interaction has begun", async () => {
    expect(await labels('when "Cancel" is |')).not.toContain("in");
  });

  it.each(["when", "disable"])(
    "does not offer in again after the area of a %s line, even when a button has its name",
    async (keyword) => {
      client.save(
        "twice/orders.vl",
        `screen "Orders"

View
  Section "Toolbar"
    Button "Cancel"
    Button "Delete order"
  Overlay "Delete order"
    Button "Cancel"
`,
      );
      expect(
        await client.labels(
          "twice/orders.vsp",
          `screen "Orders"\n\n${keyword} "Cancel" in "Delete order" |`,
        ),
      ).not.toContain("in");
    },
  );

  it("leads through a disable line after its area", async () => {
    const line = 'disable "Cancel" in "Delete order" ';
    expect(await labels(`${line}|`)).toEqual(["when"]);
    expect(await labels(`${line}when |`)).toEqual(["isSaving"]);
    expect(await sorted(`${line}when isSaving |`)).toEqual([
      "is empty",
      "is false",
      "is not empty",
      "is true",
    ]);
  });
});

describe("a spec with several layouts", () => {
  const view = (button: string) => `screen "Orders"\n\nView\n  Button "${button}"\n`;
  const spec = (...buttons: string[]) =>
    `screen "Orders"\n${buttons
      .map((button) => `\nwhen "${button}" is pressed\n  do open it\n`)
      .join("")}`;
  const unmatched = { code: "vsp.when.unmatchedLabel" };

  it("uses the unsaved content of a second layout", async () => {
    client.save("unsaved/orders.vl", view("Sort"));
    client.save("unsaved/orders.mobile.vl", view("Sort"));
    await client.open("unsaved/orders.vsp", spec("Sort", "Filter"));
    await client.open("unsaved/orders.mobile.vl", view("Filter"));
    expect(await client.diagnose("unsaved/orders.vsp")).toEqual([]);
    await client.close("unsaved/orders.mobile.vl");
    expect(await client.diagnose("unsaved/orders.vsp")).toMatchObject([unmatched]);
  });

  it("reads an open layout that was never saved, but not one of another folder", async () => {
    client.save("fresh/orders.vl", view("Sort"));
    await client.open("fresh/orders.vsp", spec("Sort", "Filter"));
    await client.open("elsewhere/orders.vl", view("Filter"));
    expect(await client.diagnose("fresh/orders.vsp")).toMatchObject([unmatched]);
    await client.open("fresh/orders.mobile.vl", view("Filter"));
    expect(await client.diagnose("fresh/orders.vsp")).toEqual([]);
    await client.close("fresh/orders.mobile.vl");
    await client.close("elsewhere/orders.vl");
  });

  it("names a layout once when it is saved and opened in different Unicode forms", async () => {
    const composed = "주문".normalize("NFC");
    const other = 'screen "History"\n\nView\n';
    client.save(`forms/${"주문".normalize("NFD")}.vl`, other);
    await client.open(`forms/${composed}.vl`, other);
    await client.open(`forms/${composed}.vsp`, spec());
    const diagnostics = await client.diagnose(`forms/${composed}.vsp`);
    expect(diagnostics).toMatchObject([{ code: "vsp.screen.mismatch" }]);
    const message = diagnostics[0]?.message;
    expect(String(message).normalize().split(`${composed}.vl`)).toHaveLength(2);
    await client.close(`forms/${composed}.vl`);
  });

  it("reads a never-saved layout of a linked folder", async () => {
    client.save("target/orders.vl", view("Sort"));
    symlinkSync(join(client.directory, "target"), join(client.directory, "shortcut"));
    await client.open("shortcut/orders.vsp", spec("Sort", "Filter"));
    await client.open("target/orders.mobile.vl", view("Filter"));
    expect(await client.diagnose("shortcut/orders.vsp")).toEqual([]);
    await client.close("target/orders.mobile.vl");
  });

  it("completes the texts of every layout once", async () => {
    const two = (second: string) => `${view("All")}  Button "${second}"\n`;
    client.save("both/orders.vl", two("Sort"));
    client.save("both/orders.mobile.vl", two("Filter"));
    expect(await client.labels("both/orders.vsp", 'screen "Orders"\n\nwhen "|"')).toEqual([
      "All",
      "Sort",
      "Filter",
    ]);
  });

  it("checks in against the areas of every layout and fixes a wrong name", async () => {
    const dialog = (title: string) => `${view("Sort")}  Overlay "${title}"\n    Button "Cancel"\n`;
    client.save("narrowed/orders.vl", dialog("Edit order"));
    client.save("narrowed/orders.mobile.vl", dialog("Delete order"));
    const text = `screen "Orders"

when "Sort" is pressed
  do sort the orders

when "Cancel" in "Edit order" is pressed
  do discard the changes

when "Cancel" in "Delete order" is pressed
  do keep the order
`;
    await client.open("narrowed/orders.vsp", text);
    expect(await client.diagnose("narrowed/orders.vsp")).toEqual([]);

    const wrong = text.replace('in "Delete order"', 'in "Delete ordr"');
    const [fix] = await client.fixes("narrowed/orders.vsp", wrong, ["quickfix"]);
    expect(fix).toMatchObject({ diagnostics: [{ code: "vsp.area.unmatched" }] });
    const [edit] = fix?.edit?.changes?.[client.uri("narrowed/orders.vsp")] ?? [];
    expect(edit && applyEdit(wrong, edit)).toBe(text);
  });

  it("checks an open spec again when a layout file is created or deleted", async () => {
    client.save("watched/orders.vl", view("Sort"));
    await client.open("watched/orders.vsp", spec("Sort", "Filter"));
    expect(await client.diagnose("watched/orders.vsp")).toMatchObject([unmatched]);

    client.save("watched/orders.mobile.vl", view("Filter"));
    await client.reportFileChange("watched/orders.mobile.vl", 1);
    expect(await client.diagnose("watched/orders.vsp")).toEqual([]);

    rmSync(join(client.directory, "watched/orders.mobile.vl"));
    await client.reportFileChange("watched/orders.mobile.vl", 3);
    expect(await client.diagnose("watched/orders.vsp")).toMatchObject([unmatched]);
  });
});

describe("code actions", () => {
  it("fixes a mistake and names the result", async () => {
    const text = 'screen "A"\n\nView\n  Buton "Save"\n';
    const [fix, ...others] = await client.fixes("fix.vl", text, ["quickfix"]);
    expect(others).toEqual([]);
    expect(fix).toMatchObject({ title: "Change to Button", kind: "quickfix", isPreferred: true });
    const [edit] = fix?.edit?.changes?.[client.uri("fix.vl")] ?? [];
    expect(edit && applyEdit(text, edit)).toBe(text.replace("Buton", "Button"));
  });

  it.each([
    ['opne "Terms"', 'open "Terms"', "Change to open"],
    ["copy the code", "do copy the code", "Start the line with do"],
  ])("fixes the unknown step %s", async (line, expected, title) => {
    const text = `${spec}\nwhen "Help" is pressed\n  ${line}\n`;
    const [fix, ...others] = await client.fixes("login.vsp", text, ["quickfix"]);
    expect(others).toEqual([]);
    expect(fix).toMatchObject({ title, kind: "quickfix", isPreferred: true });
    const [edit] = fix?.edit?.changes?.[client.uri("login.vsp")] ?? [];
    expect(edit && applyEdit(text, edit)).toBe(text.replace(line, expected));
  });

  it.each(["text", "select"])("removes the line of the field type %s", async (type) => {
    const text = spec.replace('label "Email"\n', `label "Email"\n    type ${type}\n`);
    const [fix, ...others] = await client.fixes("login.vsp", text, ["quickfix"]);
    expect(others).toEqual([]);
    expect(fix).toMatchObject({ title: "Remove this line", kind: "quickfix", isPreferred: true });
    const [edit] = fix?.edit?.changes?.[client.uri("login.vsp")] ?? [];
    expect(edit && applyEdit(text, edit)).toBe(spec);
  });

  it("marks a problem that leaves the document valid as a warning", async () => {
    await client.open("login.vsp", 'screen "Login"\n');
    expect(await client.diagnose("login.vsp")).toMatchObject([
      { severity: 2, code: "vsp.button.unused" },
    ]);
  });

  it("removes a uses line", async () => {
    const text = spec.replace("form LoginForm", 'uses "./login.vl"\n\nform LoginForm');
    const [fix, ...others] = await client.fixes("login.vsp", text, ["quickfix"]);
    expect(others).toEqual([]);
    expect(fix).toMatchObject({
      title: expect.stringMatching(/remove/i),
      kind: "quickfix",
      isPreferred: true,
      diagnostics: [{ code: "vsp.uses.removed" }],
    });
    const [edit] = fix?.edit?.changes?.[client.uri("login.vsp")] ?? [];
    expect(edit && applyEdit(text, edit)).toBe(spec.replace("form LoginForm", "\nform LoginForm"));
  });

  it("fixes a label that does not match the layout", async () => {
    const text = spec.replace('label "Email"', 'label "Emial"');
    const [fix] = await client.fixes("login.vsp", text, ["quickfix"]);
    const [edit] = fix?.edit?.changes?.[client.uri("login.vsp")] ?? [];
    expect(edit && applyEdit(text, edit)).toBe(spec);
  });

  describe("at a position", () => {
    const at = async (text: string, start: Position, end = start): Promise<CodeAction[]> => {
      await client.open("fix.vl", `screen "A"\n\nView\n${text}\n`);
      return client.request("codeAction", "fix.vl", {
        range: { start, end },
        context: { diagnostics: [] },
      });
    };

    it("offers a fix anywhere on its line", async () => {
      const text = '  Buton "Save"\n  Text "B"';
      expect(await at(text, { line: 3, character: 0 })).toHaveLength(1);
      expect(await at(text, { line: 4, character: 0 })).toEqual([]);
    });

    it("prefers the fix under the cursor", async () => {
      const actions = await at("  Stack colum gpa=md", { line: 3, character: 15 });
      expect(actions.map(({ title, isPreferred }) => [title, isPreferred])).toEqual([
        ["Change to gap", true],
        ["Change to column", false],
      ]);
    });

    it("leaves out the line after a selected line", async () => {
      const text = '  Text "B"\n  Buton "Save"';
      expect(await at(text, { line: 3, character: 0 }, { line: 4, character: 0 })).toEqual([]);
    });
  });

  it("creates a spec for a layout that has none", async () => {
    const [action] = await client.fixes("other.vl", layout, ["refactor"]);
    expect(action?.title).toBe("Create other.vsp from this layout");
    const [create, write] = action?.edit?.documentChanges ?? [];
    expect(create).toMatchObject({ kind: "create", uri: client.uri("other.vsp") });
    const draft = write !== undefined && "edits" in write ? write.edits[0] : undefined;
    expect(draft).toMatchObject({ newText: expect.stringMatching(/^screen "Login"\n/) });
    expect(draft).toMatchObject({ newText: expect.not.stringMatching(/^uses\b/m) });
  });

  it("creates the spec of the screen from a layout with a second name, once", async () => {
    const path = "second-name/orders.mobile.vl";
    const [action] = await client.fixes(path, layout, ["refactor"]);
    expect(action?.title).toBe("Create orders.vsp from this layout");
    const [create, write] = action?.edit?.documentChanges ?? [];
    expect(create).toMatchObject({ kind: "create", uri: client.uri("second-name/orders.vsp") });
    const draft = write !== undefined && "edits" in write ? write.edits[0] : undefined;
    expect(draft).toMatchObject({ newText: expect.not.stringMatching(/^uses\b/m) });
    client.save("second-name/orders.vsp", spec);
    expect(await client.fixes(path, layout, ["refactor"])).toEqual([]);
  });

  it("does not offer a spec that exists, that has a broken layout, or that cannot be created", async () => {
    client.save("done.vsp", spec);
    expect(await client.fixes("done.vl", layout, ["refactor"])).toEqual([]);
    expect(await client.fixes("broken.vl", 'screen "A"\n', ["refactor"])).toEqual([]);
    await client.open("unsaved.vsp", spec);
    expect(await client.fixes("unsaved.vl", layout, ["refactor"])).toEqual([]);
    const basic = new Editor();
    await basic.start({});
    expect(await basic.fixes("other.vl", layout)).toEqual([]);
    await basic.stop();
  });
});

describe("hover", () => {
  const hoverText = async (path: string, marked: string): Promise<string | undefined> => {
    const { text, position } = readCursor(marked);
    await client.open(path, text);
    const result = await client.request<Hover | null>("hover", path, { position });
    return result === null || !("value" in Object(result.contents))
      ? undefined
      : (result.contents as { value: string }).value;
  };

  it("says nothing about uses", async () => {
    expect(await hoverText("login.vsp", 'screen "Login"\n\nus|es "./login.vl"\n')).toBeUndefined();
  });

  it("explains do", async () => {
    const step = `${spec}\nwhen "Help" is pressed\n  d|o copy the code\n`;
    expect(await hoverText("login.vsp", step)).toContain("do copy the code");
  });

  it("explains when on a line about the screen", async () => {
    const line = `${spec}\nw|hen the screen opens\n  invalidate Sessions\n`;
    expect(await hoverText("login.vsp", line)).toContain("screen");
  });

  it("explains disable", async () => {
    const line = `${spec}\ndis|able "Sign in" when Sessions is empty\n`;
    expect(await hoverText("login.vsp", line)).toContain("cannot be used");
  });

  it.each([
    ["when", 'when "Help" i|n "Help" is pressed\n  invalidate Sessions'],
    ["disable", 'disable "Sign in" i|n "Help" when Sessions is empty'],
  ])("explains in on a %s line", async (_, marked) => {
    const text = (await hoverText("login.vsp", `${spec}\n${marked}\n`)) ?? "";
    for (const area of ["Overlay", "Section", "Tab", "List", "Table"]) {
      expect(text).toMatch(new RegExp(`\\b${area}\\b`));
    }
  });

  it.each([
    ["do", 'when "Help" is pressed\n  do write "Saved" i|n the log'],
    ["show", 'show "Write to us" i|n "Help"'],
  ])("says nothing about in on a %s line", async (_, marked) => {
    expect(await hoverText("login.vsp", `${spec}\n${marked}\n`)).toBeUndefined();
  });

  it.each(["when in becomes true", 'disable "Sign in" when in is true'])(
    "says nothing about a value named in, as in %s",
    async (written) => {
      const line = written.replace(" in ", " i|n ");
      const declared = `${spec}\nstate\n  in: boolean\n\n${line}\n`;
      expect(await hoverText("login.vsp", declared)).toBeUndefined();
    },
  );

  it("explains elements, attributes, and keywords", async () => {
    const line = (marked: string): Promise<string | undefined> =>
      hoverText("hover.vl", `screen "A"\n\nView\n  ${marked}\n`);
    expect(await line('Inp|ut "Email" width=full')).toContain("```viewlayout");
    expect(await line('Input "Email" wid|th=full')).toBeTruthy();
    expect(await line('Input "Em|ail" width=full')).toBeUndefined();
    expect(await hoverText("login.vsp", spec.replace("form L", "fo|rm L"))).toContain(
      "```viewspec",
    );
    expect(await hoverText("login.vsp", spec.replace("invalidate", "invali|date"))).toBeTruthy();
    expect(await hoverText("login.vsp", spec.replace("accessToken", "access|Token"))).toBe(
      undefined,
    );
    const named = "action send\n  input\n    mess|age\n";
    expect(await hoverText("message.vsp", named)).toBeUndefined();
    const failed = 'action send\n  exception\n    network\n      mess|age "Try again"\n';
    expect(await hoverText("message.vsp", failed)).toContain("```viewspec");
  });
});

describe("formatting", () => {
  const format = async (path: string, text: string): Promise<string> => {
    await client.open(path, text);
    const edits = await client.request<TextEdit[]>("formatting", path, {
      options: { tabSize: 2, insertSpaces: true },
    });
    return edits.reduce(applyEdit, text);
  };

  it.each(["\n", "\r\n"])("formats a document with %j line ends", async (newline) => {
    const text = ['screen "A"', "View", '  Text "B"  ', "", ""].join(newline);
    expect(await format("format.vl", text)).toBe('screen "A"\n\nView\n  Text "B"\n');
  });

  it("changes nothing in a formatted document or one with wrong indentation", async () => {
    expect(await format("login.vsp", spec)).toBe(spec);
    const broken = 'screen "A"\nView\n   Text "B"\n';
    expect(await format("format.vl", broken)).toBe(broken);
  });
});

describe("an editor without snippets", () => {
  it("receives plain text with the indentation of the line", async () => {
    const basic = new Editor();
    await basic.start({});
    const accept = (marked: string, label: string): Promise<string> =>
      basic.accept("$a}.vsp", marked, label);
    expect(await accept("|", "screen")).toBe('screen "$a}"');
    const field = await accept('screen "A"\n\nform F @a\n  |\n\naction a\n', "field");
    expect(field).toBe('screen "A"\n\nform F @a\n  field name\n    label ""\n\naction a\n');
    const items = await basic.complete("$a}.vsp", 'screen "A"\n\n|');
    expect(items.every(({ insertTextFormat }) => insertTextFormat === 1)).toBe(true);
    await basic.stop();
  });
});
