import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const extension = fileURLToPath(new URL(".", import.meta.url));
const root = join(extension, "../..");
const hasNeovim = spawnSync("nvim", ["--version"]).status === 0;

/** Types into a real Neovim without user settings, and keeps its notifications in `_G.notes`. */
class Neovim {
  readonly #directory: string;
  readonly #socket: string;
  readonly #process: ChildProcess;

  constructor(directory: string, extension: string) {
    this.#directory = directory;
    this.#socket = join(directory, `${basename(extension)}.sock`);
    this.#process = spawn(
      "nvim",
      [
        "--clean",
        "--headless",
        "-n",
        "--listen",
        this.#socket,
        "--cmd",
        "lua _G.notes = {} vim.notify = function(text) table.insert(_G.notes, text) end",
        "--cmd",
        `set runtimepath^=${extension.replaceAll(" ", "\\ ")}`,
        "--cmd",
        "luafile completion.lua",
      ],
      {
        cwd: directory,
        stdio: "ignore",
        env: { ...process.env, PATH: `${directory}${delimiter}${process.env["PATH"] ?? ""}` },
      },
    );
  }

  async start(): Promise<void> {
    await this.waitFor(() => existsSync(this.#socket));
  }

  /** Does not check the answer, because Neovim can exit before it answers. */
  async stop(): Promise<void> {
    const exit = new Promise((resolve) => {
      this.#process.once("exit", resolve);
    });
    spawnSync("nvim", ["--server", this.#socket, "--remote-send", "<Esc>:qa!<CR>"]);
    await exit;
  }

  type(keys: string): void {
    this.#remote("--remote-send", keys);
  }

  /** Evaluates a Lua expression. */
  read<T>(expression: string): T {
    const json = this.#remote("--remote-expr", `luaeval('vim.json.encode(${expression})')`);
    return JSON.parse(json) as T;
  }

  async edit(name: string, text: string): Promise<void> {
    writeFileSync(join(this.#directory, name), text);
    this.type(`<Esc>:edit! ${name}<CR>`);
    await this.waitFor(() =>
      this.read<boolean>("(vim.lsp.get_clients({ bufnr = 0 })[1] or {}).initialized == true"),
    );
  }

  text(): string {
    return this.read<string[]>("vim.api.nvim_buf_get_lines(0, 0, -1, false)").join("\n");
  }

  async waitFor(isReady: () => boolean): Promise<void> {
    const end = Date.now() + 4000;
    while (!isReady()) {
      if (Date.now() > end) {
        throw new Error(`Neovim did not get ready. Buffer:\n${this.text()}`);
      }
      await sleep(20);
    }
  }

  /** Waits for the completion menu and lists its words. */
  async menu(): Promise<string[]> {
    const words =
      'vim.tbl_map(function(item) return item.abbr ~= "" and item.abbr or item.word end, vim.fn.complete_info().items)';
    await this.waitFor(() => this.read<string[]>(words).length > 0);
    return this.read<string[]>(words);
  }

  #remote(option: string, value: string): string {
    const { status, stdout, stderr } = spawnSync(
      "nvim",
      ["--server", this.#socket, option, value],
      { encoding: "utf8" },
    );
    if (status !== 0) {
      throw new Error(stderr);
    }
    return stdout;
  }
}

/** The setup for the built-in completion that the README gives. */
const completionSetup =
  [...readFileSync(join(extension, "README.md"), "utf8").matchAll(/```lua\n([\s\S]*?)```/g)]
    .map(([, code = ""]) => code)
    .find((code) => code.includes("LspAttach")) ?? "";

const layout = readFileSync(join(root, "examples/login/login.vl"), "utf8");
const spec = readFileSync(join(root, "examples/login/login.vsp"), "utf8");

describe.skipIf(!hasNeovim)("Neovim extension", () => {
  let directory: string;
  let neovim: Neovim;

  beforeAll(async () => {
    directory = realpathSync(mkdtempSync(join(tmpdir(), "viewspec-nvim-")));
    const command = join(directory, "viewspec");
    writeFileSync(
      command,
      `#!/bin/sh\nexec "${process.execPath}" "${join(root, "packages/cli/dist/index.js")}" "$@"\n`,
    );
    chmodSync(command, 0o755);
    writeFileSync(join(directory, "completion.lua"), completionSetup);
    const released = join(directory, "viewspec.nvim");
    execFileSync(join(extension, "assemble.sh"), [released]);
    const build = spawnSync("nvim", ["--clean", "--headless", "-l", join(released, "build.lua")], {
      encoding: "utf8",
    });
    expect({ status: build.status, output: build.stderr }).toEqual({ status: 0, output: "" });
    neovim = new Neovim(directory, released);
    await neovim.start();
  }, 30_000);

  afterAll(async () => {
    await neovim.stop();
    rmSync(directory, { recursive: true, force: true });
  });

  it("recognizes, highlights, and accepts both languages", async () => {
    const problems = "vim.tbl_map(function(item) return item.message end, vim.diagnostic.get(0))";
    const captureAt = (line: number, column: number): string[] =>
      neovim.read(
        `vim.tbl_map(function(item) return item.capture end, vim.treesitter.get_captures_at_pos(0, ${line}, ${column}))`,
      );
    await neovim.edit("login.vl", layout);
    expect(neovim.read("vim.bo.filetype")).toBe("viewlayout");
    expect(captureAt(0, 0)).toEqual(["keyword"]);
    expect(captureAt(4, 0)).toEqual(["type.builtin"]);
    await neovim.edit("login.vsp", spec);
    expect(neovim.read("vim.bo.filetype")).toBe("viewspec");
    expect(captureAt(4, 0)).toEqual(["keyword"]);
    expect(neovim.read(problems)).toEqual([]);
    expect(neovim.read("_G.notes")).toEqual([]);
  });

  /** Opens and edits documents of both languages with `plugin`, and returns what Neovim said. */
  async function notificationsWith(plugin: string): Promise<string[]> {
    const other = new Neovim(directory, plugin);
    await other.start();
    try {
      for (const [file, text, filetype] of [
        ["first.vl", layout, "viewlayout"],
        ["second.vsp", spec, "viewspec"],
        ["third.vl", layout, "viewlayout"],
      ] as const) {
        await other.edit(`${basename(plugin).replaceAll(" ", "-")}-${file}`, text);
        expect(other.read("{ vim.bo.filetype, vim.bo.shiftwidth, vim.bo.expandtab }")).toEqual([
          filetype,
          2,
          true,
        ]);
      }
      other.type("Gotyped<Esc>");
      expect(other.text()).toMatch(/typed$/);
      return other.read<string[]>("_G.notes");
    } finally {
      await other.stop();
    }
  }

  /** The command that rebuilds the parsers of `plugin`, bare or quoted for a shell. */
  const rebuild = (plugin: string): RegExp =>
    new RegExp(`nvim -l (["']?)${join(plugin, "build.lua").replace(/[.+]/g, "\\$&")}\\1`);

  it("says once why it cannot highlight with stale parsers, and how to rebuild them", async () => {
    const stale = join(directory, "stale");
    cpSync(join(directory, "viewspec.nvim"), stale, { recursive: true });
    for (const language of ["viewlayout", "viewspec"]) {
      appendFileSync(
        join(stale, "queries", language, "highlights.scm"),
        "(no_such_node) @keyword\n",
      );
    }
    const notes = await notificationsWith(stale);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain("Invalid node type");
    expect(notes[0]?.split("\n").length).toBeLessThanOrEqual(2);
    expect(notes[0]).not.toMatch(/\.lua:\d+:/);
    expect(notes[0]).toMatch(rebuild(stale));
  });

  it("says once how to build parsers that were never built, with a command a shell runs", async () => {
    const unbuilt = join(directory, "never built");
    execFileSync(join(extension, "assemble.sh"), [unbuilt]);
    const notes = await notificationsWith(unbuilt);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain("No parser for language");
    expect(notes[0]).toMatch(rebuild(unbuilt));
    const [command = ""] = /nvim -l .*$/m.exec(notes[0] ?? "") ?? [];
    const build = spawnSync("sh", ["-c", command.replace("nvim", "nvim --clean --headless")], {
      encoding: "utf8",
    });
    expect({ status: build.status, output: build.stderr }).toEqual({ status: 0, output: "" });
    expect(existsSync(join(unbuilt, "parser", "viewspec.so"))).toBe(true);
  }, 30_000);

  it("completes elements, values, and labels while typing", async () => {
    await neovim.edit("new.vl", 'screen "New"\n\nView\n');
    neovim.type("GoSt");
    neovim.type("<C-x><C-o>");
    expect(await neovim.menu()).toContain("Stack");
    neovim.type("<C-n><C-y>");
    await neovim.waitFor(() => neovim.text().includes("\n  Stack "));
    expect(await neovim.menu()).toEqual(["column", "row"]);
    neovim.type("<C-n><C-y>");
    await neovim.waitFor(() => neovim.text().includes("Stack column"));
    expect(neovim.text()).toContain("\n  Stack column");

    await neovim.edit("login.vsp", 'screen "Login"\n\nuses "./login.vl"\n\n');
    neovim.type('Gowhen "');
    expect(await neovim.menu()).toContain("Forgot Password?");
    neovim.type("<C-e>");
  });

  it("indents the lines of a longer suggestion", async () => {
    await neovim.edit(
      "login.vsp",
      'screen "Login"\n\nuses "./login.vl"\n\nform F @a\n\naction a\n',
    );
    neovim.type("5Gofie<C-x><C-o>");
    await neovim.menu();
    neovim.type("<C-n><C-y>");
    await neovim.waitFor(() => neovim.text().includes("label "));
    expect(neovim.text()).toContain('form F @a\n  field name\n    label ""\n\naction a');
  });

  it("marks a mistake and fixes it", async () => {
    await neovim.edit("wrong.vl", 'screen "A"\n\nView\n  Buton "Save"\n');
    await neovim.waitFor(() => neovim.read<number>("#vim.diagnostic.get(0)") === 1);
    neovim.type("4G:lua vim.lsp.buf.code_action({ apply = true })<CR>");
    await neovim.waitFor(() => neovim.text().includes('  Button "Save"'));
    await neovim.waitFor(() => neovim.read<number>("#vim.diagnostic.get(0)") === 0);
  });

  it("formats, and writes a spec for a layout", async () => {
    await neovim.edit("shop.vl", 'screen "Shop"\nView\n  Button "Buy"\n');
    neovim.type(":lua vim.lsp.buf.format()<CR>");
    await neovim.waitFor(() => neovim.text() === 'screen "Shop"\n\nView\n  Button "Buy"');
    neovim.type(":lua vim.lsp.buf.code_action({ apply = true })<CR>");
    await neovim.waitFor(() =>
      neovim.read<boolean>('vim.fn.bufnr("shop.vsp") > 0 and vim.fn.bufloaded("shop.vsp") == 1'),
    );
    expect(neovim.read<string[]>('vim.fn.getbufline("shop.vsp", 1, "$")').join("\n")).toContain(
      'when "Buy" is pressed',
    );
  });

  it("stops highlighting when the file type changes", async () => {
    await neovim.edit("plain.vl", 'screen "A"\n');
    const isHighlighted =
      "vim.treesitter.highlighter.active[vim.api.nvim_get_current_buf()] ~= nil";
    expect(neovim.read(isHighlighted)).toBe(true);
    neovim.type(":let b:undo_ftplugin .= ' | let b:undone = 1'<CR>:set filetype=text<CR>");
    expect(neovim.read(isHighlighted)).toBe(false);
    expect(neovim.read("vim.b.undone")).toBe(1);
  });

  it("indents after a line that contains others", async () => {
    await neovim.edit("indent.vl", 'screen "A"\n\nView\n');
    neovim.type("GoStack row<Esc>");
    expect(neovim.text()).toBe('screen "A"\n\nView\n  Stack row');
  });

  it("completes pins and scrolling while typing", async () => {
    await neovim.edit("chat.vl", 'screen "Chat"\n\nView\n');
    neovim.type("GoLis");
    expect(await neovim.menu()).toEqual(["List"]);
    neovim.type('<C-e><Esc>ccScroll vertical<CR>  List "Messages"<CR>Button "Newest" pin=bottom-');
    expect(await neovim.menu()).toEqual(["bottom-left", "bottom-right"]);
    neovim.type("<C-n><C-n><C-y><Esc>:write<CR>");
    await neovim.waitFor(() => neovim.text().endsWith("pin=bottom-right"));

    await neovim.edit("chat.vsp", 'screen "Chat"\n\nuses "./chat.vl"\n');
    neovim.type('Goshow "Newest" when "Messages" is n');
    expect(await neovim.menu()).toEqual(["not at the end", "not at the start"]);
    neovim.type('<C-e><Esc>ccwhen "Messages" is scrolled to the e');
    expect(await neovim.menu()).toEqual(["end"]);
    neovim.type("<C-e>");
  });

  it("draws elements and values in a color of their own without a theme", async () => {
    await neovim.edit("color.vl", 'screen "A"\n\nView\n  Button "B" pin=bottom\n');
    const color = (group: string): number | null =>
      neovim.read(`vim.api.nvim_get_hl(0, { name = "${group}", link = false }).fg`);
    const plain = color("Normal");
    for (const column of [2, 17]) {
      const [capture = ""] = neovim.read<string[]>(
        `vim.tbl_map(function(item) return item.capture end, vim.treesitter.get_captures_at_pos(0, 3, ${column}))`,
      );
      expect([capture, color(`@${capture}`)]).not.toContain(plain);
      expect(capture).toMatch(/builtin$/);
    }
  });
});
