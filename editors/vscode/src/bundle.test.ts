import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, it } from "vitest";

const extension = fileURLToPath(new URL("..", import.meta.url));
let directory: string;

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "viewspec-vscode-"));
  const { status, stderr } = spawnSync(
    join(extension, "node_modules/.bin/rolldown"),
    ["--config", "--dir", join(directory, "dist")],
    { cwd: extension, encoding: "utf8" },
  );
  expect({ status, stderr }).toMatchObject({ status: 0 });
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

it("contains the file that VS Code loads", () => {
  const { main } = JSON.parse(readFileSync(join(extension, "package.json"), "utf8")) as {
    main: string;
  };
  expect(existsSync(join(directory, main))).toBe(true);
});

it("contains the licenses of the packages in it", () => {
  const notices = readFileSync(join(directory, "dist/THIRD_PARTY_LICENSES.txt"), "utf8");
  expect(notices).toContain("vscode-languageclient 12");
  expect(notices).toContain("brace-expansion 5");
  expect(notices).toContain("Permission is hereby granted");
});

it.each([
  ["LICENSE", "../../LICENSE"],
  ["../zed/LICENSE", "../../LICENSE"],
  ["icon.png", "../../docs/images/logo.png"],
])("has the same %s as the repository", (copy, original) => {
  expect(readFileSync(join(extension, copy))).toEqual(readFileSync(join(extension, original)));
});

it("contains a server that answers where the extension starts it", async () => {
  const source = readFileSync(join(extension, "src/extension.ts"), "utf8");
  const file = source.match(/asAbsolutePath\("([^"]+)"\)/)?.[1] ?? "";
  const server = spawn(process.execPath, [join(directory, file), "--stdio"]);
  const request = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { processId: null, rootUri: null, capabilities: {} },
  });
  server.stdin.write(`Content-Length: ${request.length}\r\n\r\n${request}`);
  let reply = "";
  for await (const chunk of server.stdout) {
    reply += String(chunk);
    if (reply.includes('"completionProvider"')) {
      break;
    }
  }
  server.kill();
  expect(reply).toContain('"completionProvider"');
});
