import { spawnSync } from "node:child_process";
import {
  existsSync,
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

  it.each(["", ".", "..", "screens/", ".vl", "screens/.vsp"])(
    "does not accept the name %j",
    (name) => {
      expect(runCli("init", name)).toEqual({
        status: 1,
        stdout: "",
        stderr: `"${name}" does not name a screen. Use a name such as screens/login.\n`,
      });
      expect(readdirSync(directory)).toEqual([]);
    },
  );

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
