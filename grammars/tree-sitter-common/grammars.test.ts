import { spawnSync } from "node:child_process";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { elements, keywords, stepNames } from "@viewspec/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../", import.meta.url));
let temporary: string;

beforeAll(() => {
  temporary = mkdtempSync(join(tmpdir(), "viewspec-grammars-"));
});

afterAll(() => {
  rmSync(temporary, { recursive: true, force: true });
});

function writeTemporary(name: string, text: string): string {
  const path = join(temporary, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
  return path;
}

describe.each([
  ["viewlayout", "vl"],
  ["viewspec", "vsp"],
])("tree-sitter-%s", (name, extension) => {
  const directory = join(root, `grammars/tree-sitter-${name}`);
  const examples = globSync(join(root, `examples/**/*.${extension}`)).sort();

  const run = (...args: string[]): { status: number | null; output: string } => {
    const { status, stdout, stderr } = spawnSync(
      fileURLToPath(new URL("node_modules/.bin/tree-sitter", import.meta.url)),
      args,
      {
        cwd: directory,
        encoding: "utf8",
        maxBuffer: 1 << 28,
        env: { ...process.env, TREE_SITTER_LIBDIR: join(temporary, name) },
      },
    );
    return { status, output: `${stdout}${stderr}` };
  };

  const capture = (text: string): Map<string, string> => {
    const file = writeTemporary(`capture.${extension}`, text);
    const { output } = run("query", "--captures", "queries/highlights.scm", file);
    const captures = output.matchAll(/capture: \d+ - (\S+), .*? text: `(.*)`$/gm);
    return new Map([...captures].map(([, kind = "", word = ""]) => [word, kind]));
  };

  it("has a parser that was generated from its grammar", () => {
    const output = join(temporary, `${name}-generated`);
    mkdirSync(output);
    expect(run("generate", "--output", output).status).toBe(0);
    for (const file of ["parser.c", "grammar.json", "node-types.json"]) {
      expect(readFileSync(join(directory, "src", file), "utf8")).toBe(
        readFileSync(join(output, file), "utf8"),
      );
    }
  });

  it("builds the expected trees", () => {
    expect(run("test")).toMatchObject({ status: 0 });
  }, 30_000);

  it("parses every example without an error", () => {
    expect(examples.length).toBeGreaterThan(80);
    const { status, output } = run("parse", "--quiet", ...examples);
    expect({ status, errors: output.match(/^.*\((?:ERROR|MISSING).*$/gm) }).toEqual({
      status: 0,
      errors: null,
    });
  }, 30_000);

  it("finishes on documents that are cut off, deeply nested, or not text", () => {
    const cut = examples.flatMap((file, index) => {
      const text = readFileSync(file, "utf8");
      return [0.3, 0.6, 0.9].map((share) =>
        writeTemporary(
          `cut/${index}-${share}.${extension}`,
          text.slice(0, Math.floor(text.length * share)),
        ),
      );
    });
    const deep = Array.from({ length: 1000 }, (_, depth) => `${"  ".repeat(depth)}Card`).join("\n");
    const files = [
      ...cut,
      writeTemporary(`deep.${extension}`, deep),
      writeTemporary(`binary.${extension}`, "\u0000\u0001\n \u0002\n\t\n"),
      writeTemporary(`empty.${extension}`, ""),
      writeTemporary(`blank.${extension}`, "\n  \n\t\n   "),
    ];
    const { status, output } = run("parse", "--quiet", "--stat", ...files);
    expect(status).toBeLessThanOrEqual(1);
    expect(output).toContain(`Total parses: ${files.length};`);
  }, 30_000);

  it.each([
    ["Windows line ends", (text: string) => text.replaceAll("\n", "\r\n")],
    ["no line end at the end", (text: string) => text.trimEnd()],
    ["spaces on blank lines", (text: string) => text.replaceAll("\n\n", "\n      \n")],
  ])("reads the same tree with %s", (_name, change) => {
    const text =
      extension === "vl"
        ? 'screen "A"\n\nView\n  Card\n    Text "B"\n\n    Text "C"\n\n  Text "D"\n'
        : 'screen "A"\n\naction a\n  success\n    open "B"\n\n    open "C"\n\naction b\n';
    const parse = (content: string): string => {
      const { output } = run("parse", "--no-ranges", writeTemporary(`form.${extension}`, content));
      return output;
    };
    expect(parse(text)).not.toContain("ERROR");
    expect(parse(change(text))).toBe(parse(text));
  });

  it("keeps an unclosed string from reaching the next line", () => {
    const [start, line] =
      extension === "vl" ? ["View", '  Text "Open'] : ["action a", '  success\n    open "Open'];
    const next = extension === "vl" ? '  Text "Next"' : '    open "Next"';
    const file = writeTemporary(`open.${extension}`, `${start}\n${line}\n${next}\n`);
    const tree = run("parse", file).output;
    expect(tree).toContain("ERROR");
    expect(tree.match(/\(string /g)).toHaveLength(1);
    expect(tree).toMatch(
      /\((?:element|step) \[\d, \d\] - \[\d, \d+\]\s+name: [^\n]+\s+(?:text|argument): \(string/,
    );
  });

  it("highlights the first word of every line", () => {
    if (extension === "vl") {
      const captures = capture(
        `screen "A"\n\nView\n${elements.map((element) => `  ${element.name}`).join("\n")}\n`,
      );
      expect(captures.get("screen")).toBe("keyword");
      expect(elements.filter((element) => captures.get(element.name) !== "type.builtin")).toEqual(
        [],
      );
      return;
    }
    const captures = capture(
      [
        ...keywords.filter(({ parents }) => parents.includes("document")).map(toLine),
        "form F @a",
        ...nest("form", 1),
        "action a",
        ...nest("action", 1),
        "  exception",
        "    failed",
        ...nest("exceptionCase", 3),
        'when Link "A" is pressed',
        ...nest("when", 1),
      ].join("\n"),
    );
    const plain = keywords.filter(
      ({ name }) => captures.get(name) !== (stepNames.includes(name) ? "function" : "keyword"),
    );
    expect(plain.map((keyword) => keyword.name)).toEqual([]);
    const position = capture('show "A" when "B" is not at the end\n');
    expect(["not", "at", "the", "end"].map((word) => position.get(word))).toEqual([
      "keyword",
      "keyword",
      "keyword",
      "constant.builtin",
    ]);
    const misspelled = capture('when "A" is pressed\n  opne "B"\n');
    expect(misspelled.get('opne "B"')).toBe("comment");
  });

  it.runIf(extension === "vsp")("highlights only the string of a uses line", () => {
    expect([...capture('uses "./login.vl"\n')]).toEqual([['"./login.vl"', "string"]]);
  });

  it.runIf(extension === "vsp")("highlights the lines that start without the user", () => {
    const captures = capture(
      [
        "when the screen opens",
        "  invalidate Trips",
        "when the screen closes",
        "  do stop the guidance",
        "when Trips becomes empty",
        "  run reload",
        "when isDriving becomes not empty",
        '  close "Menu"',
        "",
      ].join("\n"),
    );
    const expected = {
      when: "keyword",
      the: "keyword",
      screen: "keyword",
      opens: "keyword",
      closes: "keyword",
      becomes: "keyword",
      not: "keyword",
      empty: "constant.builtin",
      isDriving: "property",
      Trips: "type",
      invalidate: "function",
      do: "function",
      run: "function",
      reload: "property",
      close: "function",
      '"Menu"': "string",
    };
    expect(
      Object.fromEntries(Object.keys(expected).map((word) => [word, captures.get(word)])),
    ).toEqual(expected);
  });

  it.runIf(extension === "vsp")(
    "highlights the lines that say when something cannot be used",
    () => {
      const text = [
        'disable "Search" when isDriving is true',
        'disable "Save" when canSave is false',
        'disable "Send" when query is empty',
        'disable "Clear" when Trips is not empty',
        "",
      ].join("\n");
      const tree = run("parse", writeTemporary(`disable.${extension}`, text)).output;
      expect(tree).not.toMatch(/ERROR|MISSING/);

      const captures = capture(text);
      const expected = {
        disable: "keyword",
        when: "keyword",
        is: "keyword",
        not: "keyword",
        '"Search"': "string",
        isDriving: "property",
        Trips: "type",
        true: "constant.builtin",
        false: "constant.builtin",
        empty: "constant.builtin",
      };
      expect(
        Object.fromEntries(Object.keys(expected).map((word) => [word, captures.get(word)])),
      ).toEqual(expected);
    },
  );

  it.runIf(extension === "vsp")("highlights the lines that are narrowed with in", () => {
    const text = [
      'when "Cancel" in "Delete order" is pressed',
      'when Button "Close" or "Back" in "Edit order" is pressed',
      'disable "Save" in "Order form" when isSaving is true',
      "",
    ].join("\n");
    const tree = run("parse", writeTemporary(`area.${extension}`, text)).output;
    expect(tree).not.toMatch(/ERROR|MISSING/);

    const captures = capture(text);
    const expected = {
      in: "keyword",
      '"Delete order"': "string",
      '"Edit order"': "string",
      '"Order form"': "string",
      "is pressed": "keyword",
      isSaving: "property",
      true: "constant.builtin",
    };
    expect(
      Object.fromEntries(Object.keys(expected).map((word) => [word, captures.get(word)])),
    ).toEqual(expected);
  });
});

/** Writes a line that uses a keyword, taken from its example. */
function toLine({ example }: { example: string }): string {
  return example.split("\n")[0] ?? "";
}

/** Writes every keyword that fits in the parent, with everything that fits in those. */
function nest(parent: string, depth: number): string[] {
  return keywords
    .filter(({ name, parents }) => parents.includes(parent) && name !== "exception")
    .flatMap((keyword) => [
      `${"  ".repeat(depth)}${toLine(keyword)}`,
      ...(keyword.name === parent ? [] : nest(keyword.name, depth + 1)),
    ]);
}

describe("queries in the editor extensions", () => {
  const copies = [
    ["editors/neovim/queries", "viewlayout"],
    ["editors/neovim/queries", "viewspec"],
    ["editors/zed/languages", "viewlayout"],
    ["editors/zed/languages", "viewspec"],
  ] as const;

  it.each(copies)("%s/%s has the queries of its grammar", (folder, name) => {
    const source = join(root, `grammars/tree-sitter-${name}/queries`);
    for (const file of readdirSync(source)) {
      expect(readFileSync(join(root, folder, name, file), "utf8")).toBe(
        readFileSync(join(source, file), "utf8"),
      );
    }
  });
});
