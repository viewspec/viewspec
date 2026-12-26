import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PreviewState } from "./preview.js";

const cliPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const layout = (text: string): string => `screen "Login"\n\nView\n  Text "${text}"\n`;

let directory: string;
let file: string;
let running: ChildProcess[];

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "viewspec-preview-"));
  file = join(directory, "login.vl");
  running = [];
  writeFileSync(file, layout("First"));
});

afterEach(() => {
  for (const child of running) {
    child.kill();
  }
  rmSync(directory, { recursive: true, force: true });
});

function run(...args: string[]): ChildProcess {
  const child = spawn(process.execPath, [cliPath, "preview", ...args], { cwd: directory });
  running.push(child);
  return child;
}

async function start(): Promise<string> {
  const [output] = (await once(run("login.vl").stdout ?? process.stdout, "data")) as [Buffer];
  return output.toString().match(/http:\S+/)?.[0] ?? "";
}

async function fail(...args: string[]): Promise<{ status: number; stderr: string }> {
  const child = run(...args);
  let stderr = "";
  child.stderr?.on("data", (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  const [status] = (await once(child, "close")) as [number];
  return { status, stderr };
}

async function* readStates(url: string): AsyncGenerator<PreviewState, void> {
  const { body } = await fetch(new URL("/events", url));
  let text = "";
  for await (const chunk of (body ?? new ReadableStream()).pipeThrough(new TextDecoderStream())) {
    text += chunk;
    const events = text.split("\n\n");
    text = events.pop() ?? "";
    for (const event of events) {
      yield JSON.parse(event.slice("data: ".length)) as PreviewState;
    }
  }
}

async function next(states: AsyncGenerator<PreviewState, void>): Promise<PreviewState> {
  const { value } = await states.next();
  if (!value) {
    throw new Error("The event stream ended.");
  }
  return value;
}

/** A large file can be read before it is written completely, so other states may come first. */
async function until(
  states: AsyncGenerator<PreviewState, void>,
  isExpected: (state: PreviewState) => boolean,
): Promise<PreviewState> {
  const state = await next(states);
  return isExpected(state) ? state : until(states, isExpected);
}

function readStatus(url: string, method: string, host?: string): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    request(url, { method, headers: host === undefined ? {} : { host } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    })
      .on("error", reject)
      .end();
  });
}

describe("viewspec preview", () => {
  it("serves a page for the file", async () => {
    const response = await fetch(await start());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(await response.text()).toContain("<h1>login.vl</h1>");
  });

  it("sends a new wireframe on every save", async () => {
    const states = readStates(await start());
    expect((await next(states)).svg).toContain(">First</text>");
    writeFileSync(file, layout("Second"));
    expect((await next(states)).svg).toContain(">Second</text>");
  });

  it("notices editors that replace the file when saving", async () => {
    const states = readStates(await start());
    await next(states);
    writeFileSync(join(directory, "login.vl~"), layout("Replaced"));
    renameSync(join(directory, "login.vl~"), file);
    expect((await next(states)).svg).toContain(">Replaced</text>");
  });

  it("keeps the last wireframe while the file has problems", async () => {
    const states = readStates(await start());
    await next(states);
    writeFileSync(file, layout("Second").replace("Text", "Txt"));
    const broken = await next(states);
    expect(broken.svg).toContain(">First</text>");
    expect(broken.problems).toMatchObject([{ line: 4, column: 3 }]);
    writeFileSync(file, layout("Third"));
    expect(await next(states)).toMatchObject({ problems: [] });
  });

  it("keeps the last wireframe when the file is removed", async () => {
    const states = readStates(await start());
    await next(states);
    rmSync(file);
    const removed = await next(states);
    expect(removed.svg).toContain(">First</text>");
    expect(removed.problems).toHaveLength(1);
  });

  it("follows a link to a file in another folder", async () => {
    const linked = join(directory, "linked");
    mkdirSync(linked);
    writeFileSync(join(linked, "real.vl"), layout("First"));
    rmSync(file);
    symlinkSync(join(linked, "real.vl"), file);
    const states = readStates(await start());
    await next(states);
    writeFileSync(join(linked, "real.vl"), layout("Second"));
    expect((await next(states)).svg).toContain(">Second</text>");
  });

  it("keeps running when a document cannot be drawn", async () => {
    const states = readStates(await start());
    await next(states);
    const cards = Array.from({ length: 3000 }, (_, index) => `${"  ".repeat(index + 1)}Card`);
    writeFileSync(file, `screen "Deep"\n\nView\n${cards.join("\n")}\n`);
    const failed = await until(states, ({ problems }) =>
      problems.some(({ message }) => message.includes("The wireframe cannot be drawn")),
    );
    expect(failed.svg).toContain(">First</text>");
    writeFileSync(file, layout("Second"));
    await until(states, ({ svg }) => svg?.includes(">Second</text>") === true);
  });

  it("shows problems when nothing could be drawn yet", async () => {
    writeFileSync(file, "broken");
    const state = await next(readStates(await start()));
    expect(state.svg).toBeUndefined();
    expect(state.problems.length).toBeGreaterThan(0);
  });

  it("answers only local page requests", async () => {
    const url = await start();
    expect(await readStatus(url, "GET", "evil.example")).toBe(403);
    expect(await readStatus(url, "GET", new URL(url).host.replace("127.0.0.1", "localhost"))).toBe(
      200,
    );
    expect(await readStatus(url, "GET", "localhost")).toBe(200);
    expect(await readStatus(url, "GET", "localhost.evil.example")).toBe(403);
    expect(await readStatus(url, "POST")).toBe(405);
    expect(await readStatus(`${url}login.vl`, "GET")).toBe(404);
  });

  it.each([
    [["nope.vl"], "No files matched: nope.vl"],
    [["login.vsp"], "preview draws .vl files"],
    [[], "Usage: viewspec"],
    [["login.vl", "other.vl"], "Usage: viewspec"],
    [["login.vl", "--port", "abc"], "Usage: viewspec"],
    [["login.vl", "--prot", "1"], "Usage: viewspec"],
  ])("fails for %j", async (args, message) => {
    const { status, stderr } = await fail(...args);
    expect(status).toBe(1);
    expect(stderr).toContain(message);
  });

  it("fails for a link that points at itself", async () => {
    symlinkSync(join(directory, "loop.vl"), join(directory, "loop.vl"));
    expect(await fail("loop.vl")).toEqual({ status: 1, stderr: "No files matched: loop.vl\n" });
  });

  it("says when the port is taken", async () => {
    const { port } = new URL(await start());
    const { status, stderr } = await fail("login.vl", "--port", port);
    expect(status).toBe(1);
    expect(stderr).toContain("Cannot start the preview: ");
    expect(stderr).toContain(port);
  });
});
