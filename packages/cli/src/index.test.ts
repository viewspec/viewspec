import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const cliPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const formatted = 'screen "Login"\n\nView\n  Text "Hello"\n';
const unformatted = 'screen "Login"\nView\n  Text "Hello"\n';

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "viewspec-cli-"));
  writeFileSync(join(directory, "login.vl"), formatted);
  writeFileSync(join(directory, "notes.txt"), "notes");
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function runCli(...args: string[]): { status: number | null; stderr: string } {
  const { status, stderr } = spawnSync(process.execPath, [cliPath, ...args], {
    cwd: directory,
    encoding: "utf8",
  });
  return { status, stderr };
}

function save(path: string, text: string): void {
  mkdirSync(dirname(join(directory, path)), { recursive: true });
  writeFileSync(join(directory, path), text);
}

function check(...args: string[]): { status: number | null; stdout: string; stderr: string } {
  const { status, stdout, stderr } = spawnSync(process.execPath, [cliPath, "check", ...args], {
    cwd: directory,
    encoding: "utf8",
  });
  return { status, stdout, stderr };
}

it("prints the version of the CLI package", () => {
  const copy = join(directory, "cli");
  cpSync(dirname(cliPath), join(copy, "dist"), { recursive: true });
  symlinkSync(
    fileURLToPath(new URL("../node_modules", import.meta.url)),
    join(copy, "node_modules"),
  );
  writeFileSync(join(copy, "package.json"), '{ "type": "module", "version": "9.8.7" }');
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(copy, "dist/index.js"), "--version"],
    { cwd: directory, encoding: "utf8" },
  );
  expect({ status, stdout, stderr }).toEqual({ status: 0, stdout: "9.8.7\n", stderr: "" });
});

it("mentions --version in the usage and rejects arguments after it", () => {
  const { status, stderr } = runCli("--version", "extra");
  expect(status).toBe(1);
  expect(stderr).toContain("Usage: viewspec");
  expect(stderr).toContain("--version");
});

describe.each([["check"], ["format", "--check"]])("viewspec %s %s", (...command) => {
  it.each(["login.vl", "./**/*.vl", "*.vl", "**/*.vl", "*.{vl,vsp}"])(
    "passes when %s matches a valid file",
    (pattern) => {
      expect(runCli(...command, pattern)).toEqual({ status: 0, stderr: "" });
    },
  );

  it.each(["nope.vl", "nope/**/*.vl", "notes.txt", "."])(
    "fails when %s matches no files",
    (pattern) => {
      expect(runCli(...command, pattern)).toEqual({
        status: 1,
        stderr: `No files matched: ${pattern}\n`,
      });
    },
  );

  it("reports every unmatched argument alongside matched files", () => {
    expect(runCli(...command, "login.vl", "nope.vl", "nope.vsp")).toEqual({
      status: 1,
      stderr: "No files matched: nope.vl\nNo files matched: nope.vsp\n",
    });
  });

  it("prints usage and fails without file arguments", () => {
    const { status, stderr } = runCli(...command);
    expect(status).toBe(1);
    expect(stderr).toContain("Usage: viewspec");
  });
});

it("still checks matched files when another argument is unmatched", () => {
  writeFileSync(join(directory, "broken.vl"), 'screen "Broken"\n');
  const { status, stderr } = runCli("check", "broken.vl", "nope.vl");
  expect(status).toBe(1);
  expect(stderr).toContain("No files matched: nope.vl");
  expect(stderr).toContain("vl.view.root");
});

it("still formats matched files when another argument is unmatched", () => {
  const path = join(directory, "messy.vl");
  writeFileSync(path, unformatted);
  expect(runCli("format", "messy.vl", "nope.vl", "--write").status).toBe(1);
  expect(readFileSync(path, "utf8")).toBe(formatted);
});

it("checks every extension in a brace pattern", () => {
  writeFileSync(join(directory, "broken.vsp"), "resource Items\n");
  const { status, stderr } = runCli("check", "*.{vl,vsp}");
  expect(status).toBe(1);
  expect(stderr).toContain("broken.vsp");
});

it("reads a path with glob characters as that file", () => {
  writeFileSync(join(directory, "[id].vl"), formatted);
  expect(runCli("check", "[id].vl")).toEqual({ status: 0, stderr: "" });
});

it("skips a link without a target", () => {
  symlinkSync(join(directory, "nowhere"), join(directory, "broken.vl"));
  symlinkSync(join(directory, "loop.vl"), join(directory, "loop.vl"));
  expect(runCli("check", "*.vl")).toEqual({ status: 0, stderr: "" });
});

it("checks the files in a linked folder", () => {
  mkdirSync(join(directory, "shared"));
  writeFileSync(join(directory, "shared", "broken.vl"), 'screen "Broken"\n');
  mkdirSync(join(directory, "screens"));
  symlinkSync(join(directory, "shared"), join(directory, "screens", "linked"));
  symlinkSync(join(directory, "screens"), join(directory, "screens", "loop"));
  const { status, stderr } = runCli("check", "screens/**/*.vl");
  expect(status).toBe(1);
  expect(stderr).toContain("vl.view.root");
});

it("reads a linked folder as the folder it points to", () => {
  mkdirSync(join(directory, "shared", "specs"), { recursive: true });
  writeFileSync(join(directory, "shared", "a.vl"), 'screen "A"\n\nView\n  Buton "B"\n');
  writeFileSync(join(directory, "shared", "specs", "a.vsp"), 'screen "A"\n');
  writeFileSync(join(directory, "shared", "specs", "a.vl"), 'screen "A"\n\nView\n');
  symlinkSync(join(directory, "shared", "specs"), join(directory, "linked"));
  symlinkSync(join(directory, "shared"), join(directory, "other"));
  expect(check("linked/**/*.vsp")).toEqual({
    status: 0,
    stdout: "shared/specs/a.vsp: a.vl\n",
    stderr: "",
  });
  expect(runCli("check", "**/*.vl").stderr.match(/vl\.keyword\.unknown/g)).toHaveLength(1);
});

it("skips installed packages", () => {
  mkdirSync(join(directory, "node_modules"));
  writeFileSync(join(directory, "node_modules", "broken.vl"), "broken");
  expect(runCli("check", "**/*.vl")).toEqual({ status: 0, stderr: "" });

  mkdirSync(join(directory, "old_node_modules", "node_modules"), { recursive: true });
  writeFileSync(join(directory, "old_node_modules", "a.vl"), 'screen "A"\n\nView\n');
  writeFileSync(join(directory, "old_node_modules", "node_modules", "broken.vl"), "broken");
  expect(runCli("check", "old_node_modules/**/*.vl")).toEqual({ status: 0, stderr: "" });
});

it.each(["node_modules/*.vl", "{src,node_modules}/*.vl", "@(src|node_modules)/*.vl"])(
  "reads installed packages that %s names",
  (pattern) => {
    mkdirSync(join(directory, "node_modules"));
    writeFileSync(join(directory, "node_modules", "broken.vl"), "broken");
    expect(runCli("check", pattern).stderr).toContain("broken.vl:1:1");
  },
);

it("fails for a spec with a uses line and says to remove it", () => {
  writeFileSync(join(directory, "login.vsp"), 'screen "Login"\n\nuses "./login.vl"\n');
  const { status, stderr } = runCli("check", "login.vsp");
  expect(status).toBe(1);
  expect(stderr.trim().split("\n")).toEqual([
    expect.stringMatching(/login\.vsp:3:1 vsp\.uses\.removed .*[Rr]emove/),
  ]);
});

describe("viewspec check on a paired spec", () => {
  const spec = 'screen "Login"\n\nwhen "Helo" is pressed\n  open "Menu"\n';

  it("compares a spec with its layout even when only the spec is given", () => {
    writeFileSync(join(directory, "login.vsp"), spec);
    const { status, stderr } = runCli("check", "login.vsp");
    expect(status).toBe(1);
    expect(stderr).toContain("login.vsp:3:6 vsp.when.unmatchedLabel");
  });

  it("fails when the layout is a link that points at itself", () => {
    symlinkSync(join(directory, "loop.vl"), join(directory, "loop.vl"));
    writeFileSync(join(directory, "loop.vsp"), spec);
    const { status, stderr } = runCli("check", "loop.vsp");
    expect(status).toBe(1);
    expect(stderr).toContain("loop.vsp:1:");
    expect(stderr).toContain("vsp.layout.missing");
  });

  it("fails when a do line quotes a text that the layout does not have", () => {
    writeFileSync(
      join(directory, "login.vl"),
      'screen "Login"\n\nView\n  Text "Rows"\n  Button "Help"\n',
    );
    writeFileSync(
      join(directory, "login.vsp"),
      'screen "Login"\n\nwhen "Help" is pressed\n  do mark the row in "Row"\n',
    );
    const { status, stderr } = runCli("check", "login.vsp");
    expect(status).toBe(1);
    expect(stderr).toContain("login.vsp:4:22 vsp.step.unmatchedText");
  });

  it("fails when the spec and its layout name different screens", () => {
    writeFileSync(join(directory, "login.vsp"), 'screen "Sign in"\n');
    const { status, stderr } = runCli("check", "login.vsp");
    expect(status).toBe(1);
    expect(stderr).toContain("login.vsp:1:8 vsp.screen.mismatch");
    expect(stderr).toContain('"Login"');
  });

  it("prints warnings but succeeds", () => {
    writeFileSync(join(directory, "login.vl"), 'screen "Login"\n\nView\n  Button "Help"\n');
    writeFileSync(join(directory, "login.vsp"), 'screen "Login"\n');
    const { status, stderr } = runCli("check", "login.vsp");
    expect(status).toBe(0);
    expect(stderr).toMatch(/login\.vsp:1:\d+ warning vsp\.button\.unused/);
  });

  it("warns about an unused name but succeeds", () => {
    writeFileSync(join(directory, "login.vsp"), 'screen "Login"\n\nresource Products\n');
    const { status, stderr } = runCli("check", "login.vsp");
    expect(status).toBe(0);
    expect(stderr).toContain("login.vsp:3:10 warning vsp.resource.unused");
  });
});

describe("viewspec check pairs a spec by its file name", () => {
  const view = (button: string, screen = "Orders") =>
    `screen "${screen}"\n\nView\n  Button "${button}"\n`;
  const spec = (...buttons: string[]) =>
    `screen "Orders"\n${buttons
      .map((button) => `\nwhen "${button}" is pressed\n  do open it\n`)
      .join("")}`;

  it("reads every layout of the spec from disk when only the spec is given", () => {
    save("orders.vl", view("Sort"));
    save("orders.mobile.vl", view("Filter"));
    save("orders.vsp", spec("Sort", "Filter"));
    expect(runCli("check", "orders.vsp")).toEqual({ status: 0, stderr: "" });
  });

  it("does not pair a layout whose name only starts the same", () => {
    save("orders.vl", view("Sort"));
    save("orders.mobile.vl", view("Filter"));
    save("orders-old.vl", view("Export"));
    save("orders.vsp", spec("Sort", "Filter", "Export"));
    const { status, stderr } = runCli("check", "orders.vsp");
    expect(status).toBe(1);
    expect(stderr.trim().split("\n")).toEqual([
      expect.stringMatching(/orders\.vsp:9:6 vsp\.when\.unmatchedLabel .*orders\.mobile\.vl/),
    ]);
  });

  it("does not pair a layout in another folder", () => {
    save("other/orders.vl", view("Sort"));
    save("screens/orders.vsp", spec("Sort"));
    const { status, stderr } = runCli("check", "**/orders.{vl,vsp}");
    expect(status).toBe(1);
    expect(stderr).toContain("vsp.layout.missing");
  });

  it("passes a spec whose only layout has a second name", () => {
    save("orders.mobile.vl", view("Filter"));
    save("orders.vsp", spec("Filter"));
    expect(runCli("check", "orders.vsp")).toEqual({ status: 0, stderr: "" });
  });

  it("fails for a spec without a layout and names the file to add", () => {
    save("orders.vsp", spec());
    const { status, stderr } = runCli("check", "orders.vsp");
    expect(status).toBe(1);
    expect(stderr).toMatch(/orders\.vsp:1:\d+ vsp\.layout\.missing .*orders\.vl/);
  });

  it("fails for a second layout that names another screen", () => {
    save("orders.vl", view("Sort"));
    save("orders.mobile.vl", view("Sort", "Order list"));
    save("orders.vsp", spec("Sort"));
    const { status, stderr } = runCli("check", "orders.vsp");
    expect(status).toBe(1);
    expect(stderr).toMatch(/orders\.vsp:1:8 vsp\.screen\.mismatch .*orders\.mobile\.vl/);
  });

  it("fails for a spec with a second dot in its name", () => {
    save("orders.vl", view("Sort"));
    save("orders.mobile.vl", view("Sort"));
    save("orders.mobile.vsp", spec("Sort"));
    const { status, stderr } = runCli("check", "orders.mobile.vsp");
    expect(status).toBe(1);
    expect(stderr.trim().split("\n")).toEqual([
      expect.stringMatching(/orders\.mobile\.vsp:\d+:\d+ vsp\.name\.dot .*orders\.vsp/),
    ]);
  });
});

describe("viewspec check lists the pairs on stdout", () => {
  const view = 'screen "Orders"\n\nView\n  Text "All"\n';
  const spec = 'screen "Orders"\n';

  beforeEach(() => {
    rmSync(join(directory, "login.vl"));
  });

  it("lists the layouts of a spec and the layouts without a spec", () => {
    for (const name of ["orders.vl", "orders.mobile.vl", "orders-old.vl"]) {
      save(name, view);
    }
    save("orders.vsp", spec);
    expect(check("*")).toEqual({
      status: 0,
      stdout: "orders-old.vl: no .vsp\norders.vsp: orders.vl, orders.mobile.vl\n",
      stderr: "",
    });
  });

  it("names a spec by its path from the working folder, and its layouts by file name", () => {
    save("screens/orders.mobile.vl", view);
    save("screens/orders.vl", view);
    save("screens/orders.vsp", spec);
    expect(check("screens/orders.vsp")).toEqual({
      status: 0,
      stdout: "screens/orders.vsp: orders.vl, orders.mobile.vl\n",
      stderr: "",
    });
  });

  it("says nothing about a layout whose spec was not given", () => {
    save("orders.vl", view);
    save("orders.mobile.vl", view);
    save("orders.vsp", spec);
    expect(check("*.vl")).toEqual({ status: 0, stdout: "", stderr: "" });
  });

  it("names a layout that has a second name and no spec", () => {
    save("screens/orders.mobile.vl", view);
    expect(check("screens/orders.mobile.vl")).toEqual({
      status: 0,
      stdout: "screens/orders.mobile.vl: no .vsp\n",
      stderr: "",
    });
  });

  it("says nothing about a spec without a layout or with a second dot", () => {
    save("a/invoices.vsp", 'screen "Invoices"\n');
    save("b/orders.vl", view);
    save("b/orders.mobile.vsp", spec);
    save("c.vl", view);
    const { status, stdout } = check("a/invoices.vsp", "b/orders.mobile.vsp", "c.vl");
    expect({ status, stdout }).toEqual({ status: 1, stdout: "c.vl: no .vsp\n" });
  });

  it("lists the pairs and the lone layouts when there are errors", () => {
    save("broken.vl", 'screen "Broken"\n');
    save("orders.vl", view);
    save("orders.vsp", 'screen "Order list"\n');
    const { status, stdout, stderr } = check("*");
    expect({ status, stdout }).toEqual({
      status: 1,
      stdout: "broken.vl: no .vsp\norders.vsp: orders.vl\n",
    });
    expect(stderr).toContain("vl.view.root");
    expect(stderr).toContain("vsp.screen.mismatch");
  });
});

it.each([
  ["a composed spec name and a decomposed layout name", "NFC", "NFD"],
  ["a decomposed spec name and a composed layout name", "NFD", "NFC"],
])("pairs %s", (_name, specForm, layoutForm) => {
  rmSync(join(directory, "login.vl"));
  save(`${"주문".normalize(layoutForm)}.vl`, 'screen "Orders"\n\nView\n  Button "Sort"\n');
  save(
    `${"주문".normalize(specForm)}.vsp`,
    'screen "Orders"\n\nwhen "Sort" is pressed\n  do sort\n',
  );
  const { status, stdout, stderr } = check("*");
  expect({ status, stdout: stdout.normalize("NFC"), stderr }).toEqual({
    status: 0,
    stdout: "주문.vsp: 주문.vl\n".normalize("NFC"),
    stderr: "",
  });
});
