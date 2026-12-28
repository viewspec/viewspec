import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const cliPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));
let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "viewspec-init-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function runCli(...args: string[]): { status: number | null; stdout: string; stderr: string } {
  const { status, stdout, stderr } = spawnSync(process.execPath, [cliPath, ...args], {
    cwd: directory,
    encoding: "utf8",
  });
  return { status, stdout, stderr };
}

function read(path: string): string {
  return readFileSync(join(directory, path), "utf8");
}

describe("viewspec init", () => {
  it.each([[], ["--template", "form"], ["--template", "list"], ["--template", "dialog"]])(
    "creates a valid pair with %s %s",
    (...options) => {
      expect(runCli("init", "screens/product-list", ...options)).toEqual({
        status: 0,
        stdout: "Created screens/product-list.vl\nCreated screens/product-list.vsp\n",
        stderr: "",
      });
      expect(read("screens/product-list.vl")).toContain('screen "Product List"');
      expect(read("screens/product-list.vsp")).not.toMatch(/^uses\b/m);
      expect(runCli("check", "**/*.{vl,vsp}").stderr).toBe("");
      expect(runCli("format", "--check", "**/*.{vl,vsp}").status).toBe(0);
    },
  );

  it("writes a spec for a layout that exists and keeps the layout", () => {
    const layout = 'screen "Login"\n\nView\n  Button "Sign in"\n';
    writeFileSync(join(directory, "login.vl"), layout);
    expect(runCli("init", "login.vl").stdout).toBe("Created login.vsp\n");
    expect(read("login.vl")).toBe(layout);
    expect(read("login.vsp")).toContain('when "Sign in" is pressed');
    expect(read("login.vsp")).not.toMatch(/^uses\b/m);
  });

  it.each([
    ["a spec that exists", "login.vsp", ["init", "login"], "login.vsp already exists."],
    [
      "a layout that exists when a template is named",
      "login.vl",
      ["init", "login", "--template", "form"],
      "login.vl already exists. Leave out --template to write a spec for it.",
    ],
    [
      "a layout with problems",
      "login.vl",
      ["init", "login"],
      "login.vl has problems. Run viewspec check login.vl first.",
    ],
  ])("does not touch %s", (_name, file, args, message) => {
    writeFileSync(join(directory, file), "mine");
    expect(runCli(...args)).toEqual({ status: 1, stdout: "", stderr: `${message}\n` });
    expect(read(file)).toBe("mine");
    expect(existsSync(join(directory, file === "login.vl" ? "login.vsp" : "login.vl"))).toBe(false);
  });

  it.each([
    "",
    ".",
    "..",
    "screens/",
    ".vl",
    "screens/.vsp",
    ".mobile",
    "screens/.mobile",
    "screens/.mobile.vl",
    "orders.",
    "screens/orders.",
  ])("does not accept the name %j", (name) => {
    expect(runCli("init", name)).toEqual({
      status: 1,
      stdout: "",
      stderr: `"${name}" does not name a screen. Use a name such as screens/login.\n`,
    });
    expect(readdirSync(directory)).toEqual([]);
  });

  it("creates nothing when the spec is a link without a target", () => {
    symlinkSync(join(directory, "nowhere"), join(directory, "login.vsp"));
    expect(runCli("init", "login").stderr).toBe("login.vsp already exists.\n");
    expect(readdirSync(directory)).toEqual(["login.vsp"]);
  });

  it("lists the templates when the name is unknown", () => {
    const { status, stderr } = runCli("init", "login", "--template", "nope");
    expect(status).toBe(1);
    expect(stderr).toBe("Unknown template: nope. Use one of: blank, form, list, dialog.\n");
    expect(existsSync(join(directory, "login.vl"))).toBe(false);
  });

  it.each([[[]], [["one", "two"]]])("prints usage with the arguments %j", (args) => {
    const { status, stderr } = runCli("init", ...args);
    expect(status).toBe(1);
    expect(stderr).toContain("Usage: viewspec");
  });
});

describe("viewspec init of a layout with a second name", () => {
  const layout = (screen: string) => `screen "${screen}"\n\nView\n  Button "Export"\n`;

  function save(path: string, text: string): void {
    mkdirSync(join(directory, "screens"), { recursive: true });
    writeFileSync(join(directory, path), text);
  }

  function files(): string[] {
    return readdirSync(join(directory, "screens")).sort();
  }

  const checkStatus = () => runCli("check", "**/*.{vl,vsp}").status;

  it.each(["screens/orders.mobile", "screens/orders.mobile.vl", "screens/orders.mobile.vsp"])(
    "creates the layout and the spec of the screen for %s",
    (name) => {
      expect(runCli("init", name)).toEqual({
        status: 0,
        stdout: "Created screens/orders.mobile.vl\nCreated screens/orders.vsp\n",
        stderr: "",
      });
      expect(files()).toEqual(["orders.mobile.vl", "orders.vsp"]);
      expect(read("screens/orders.mobile.vl")).toContain('screen "Orders"');
      expect(read("screens/orders.vsp")).toContain('screen "Orders"');
      expect(checkStatus()).toBe(0);
    },
  );

  it.each([[[]], [["--template", "form"]]])(
    "keeps a spec that exists and takes its screen name, with %j",
    (options) => {
      const spec = 'screen "Order list"\n';
      save("screens/orders.vsp", spec);
      expect(runCli("init", "screens/orders.mobile", ...options)).toEqual({
        status: 0,
        stdout: "Created screens/orders.mobile.vl\n",
        stderr: "",
      });
      expect(files()).toEqual(["orders.mobile.vl", "orders.vsp"]);
      expect(read("screens/orders.vsp")).toBe(spec);
      expect(read("screens/orders.mobile.vl")).toContain('screen "Order list"');
      expect(read("screens/orders.mobile.vl").includes('Link "Need help?"')).toBe(
        options.includes("form"),
      );
      expect(checkStatus()).toBe(0);
    },
  );

  it("takes the screen name of the first layout and drafts the spec from the new one", () => {
    save("screens/orders.vl", layout("Order list"));
    expect(runCli("init", "screens/orders.mobile", "--template", "form")).toEqual({
      status: 0,
      stdout: "Created screens/orders.mobile.vl\nCreated screens/orders.vsp\n",
      stderr: "",
    });
    expect(files()).toEqual(["orders.mobile.vl", "orders.vl", "orders.vsp"]);
    expect(read("screens/orders.vl")).toBe(layout("Order list"));
    expect(read("screens/orders.mobile.vl")).toContain('screen "Order list"');
    expect(read("screens/orders.vsp")).toContain('screen "Order list"');
    expect(read("screens/orders.vsp")).toMatch(/^form /m);
    expect(read("screens/orders.vsp")).not.toContain('"Export"');
    expect(checkStatus()).toBe(0);
  });

  it("writes only the spec for a layout that exists", () => {
    save("screens/orders.mobile.vl", layout("Order list"));
    expect(runCli("init", "screens/orders.mobile")).toEqual({
      status: 0,
      stdout: "Created screens/orders.vsp\n",
      stderr: "",
    });
    expect(files()).toEqual(["orders.mobile.vl", "orders.vsp"]);
    expect(read("screens/orders.mobile.vl")).toBe(layout("Order list"));
    expect(read("screens/orders.vsp")).toContain('screen "Order list"');
    expect(read("screens/orders.vsp")).toContain('when "Export" is pressed');
    expect(checkStatus()).toBe(0);
  });

  it("takes the screen name of a second layout for the first one and the spec", () => {
    save("screens/orders.mobile.vl", layout("Order list"));
    expect(runCli("init", "screens/orders")).toEqual({
      status: 0,
      stdout: "Created screens/orders.vl\nCreated screens/orders.vsp\n",
      stderr: "",
    });
    expect(read("screens/orders.mobile.vl")).toBe(layout("Order list"));
    expect(read("screens/orders.vl")).toContain('screen "Order list"');
    expect(read("screens/orders.vsp")).toContain('screen "Order list"');
    expect(checkStatus()).toBe(0);
  });

  it("names the screen after the file when the spec has an empty screen name", () => {
    save("screens/orders.vsp", 'screen ""\n');
    expect(runCli("init", "screens/orders.mobile")).toEqual({
      status: 0,
      stdout: "Created screens/orders.mobile.vl\n",
      stderr: "",
    });
    expect(read("screens/orders.mobile.vl")).toContain('screen "Orders"');
    expect(read("screens/orders.vsp")).toBe('screen ""\n');
  });

  it("names the screen after the file when the first layout has an empty screen name", () => {
    save("screens/orders.vl", layout(""));
    expect(runCli("init", "screens/orders.mobile")).toEqual({
      status: 0,
      stdout: "Created screens/orders.mobile.vl\nCreated screens/orders.vsp\n",
      stderr: "",
    });
    expect(read("screens/orders.mobile.vl")).toContain('screen "Orders"');
    expect(read("screens/orders.vl")).toBe(layout(""));
  });

  it("takes the screen name of a layout when the spec has an empty one", () => {
    save("screens/orders.vsp", 'screen ""\n');
    save("screens/orders.vl", layout("Order list"));
    expect(runCli("init", "screens/orders.mobile")).toEqual({
      status: 0,
      stdout: "Created screens/orders.mobile.vl\n",
      stderr: "",
    });
    expect(read("screens/orders.mobile.vl")).toContain('screen "Order list"');
    expect(read("screens/orders.vsp")).toBe('screen ""\n');
  });

  it("passes over a folder that is named like a layout of the screen", () => {
    mkdirSync(join(directory, "screens", "orders.old.vl"), { recursive: true });
    expect(runCli("init", "screens/orders")).toEqual({
      status: 0,
      stdout: "Created screens/orders.vl\nCreated screens/orders.vsp\n",
      stderr: "",
    });
  });

  it("changes nothing when the layout and the spec exist", () => {
    save("screens/orders.mobile.vl", "mine");
    save("screens/orders.vsp", "mine too");
    expect(runCli("init", "screens/orders.mobile")).toEqual({
      status: 1,
      stdout: "",
      stderr: "screens/orders.mobile.vl already exists.\n",
    });
    expect(files()).toEqual(["orders.mobile.vl", "orders.vsp"]);
    expect(read("screens/orders.mobile.vl")).toBe("mine");
    expect(read("screens/orders.vsp")).toBe("mine too");
  });
});
