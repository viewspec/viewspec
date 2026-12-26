import { randomBytes } from "node:crypto";
import { readFileSync, watchFile } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { basename } from "node:path";
import { parseViewLayout, type Diagnostic } from "@viewspec/core";
import { renderWireframe } from "@viewspec/renderer-svg";
import { renderPage } from "./preview-page.js";

export interface PreviewState {
  /** The last wireframe that could be drawn. */
  svg?: string;
  problems: Pick<Diagnostic, "line" | "column" | "message">[];
}

const host = "127.0.0.1";
const watchInterval = 100;

/** Serves the wireframe of a layout document and pushes a new one on every save. */
export async function startPreview(path: string, port: number): Promise<string> {
  const clients = new Set<ServerResponse>();
  let source = readSource(path);
  let state = draw(source, undefined);

  const server = createServer((request, response) => {
    if (!isLocalRequest(request)) {
      response.writeHead(403).end();
    } else if (request.method !== "GET") {
      response.writeHead(405).end();
    } else if (request.url === "/") {
      sendPage(response, basename(path));
    } else if (request.url === "/events") {
      response.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-store",
      });
      response.write(toEvent(state));
      clients.add(response);
      response.on("close", () => clients.delete(response));
    } else {
      response.writeHead(404).end();
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });

  watchFile(path, { interval: watchInterval }, () => {
    const next = readSource(path);
    if (next === source) {
      return;
    }
    source = next;
    state = draw(source, state.svg);
    for (const client of clients) {
      client.write(toEvent(state));
    }
  });

  return `http://${host}:${(server.address() as AddressInfo).port}/`;
}

function readSource(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

function draw(source: string | undefined, lastSvg: string | undefined): PreviewState {
  const kept = lastSvg === undefined ? {} : { svg: lastSvg };
  const fail = (message: string): PreviewState => ({
    ...kept,
    problems: [{ line: 1, column: 1, message }],
  });
  if (source === undefined) {
    return fail("The file cannot be read.");
  }
  try {
    const { diagnostics, ...layout } = parseViewLayout(source);
    const problems = diagnostics.map(({ line, column, message }) => ({ line, column, message }));
    return problems.length > 0
      ? { ...kept, problems }
      : { svg: renderWireframe({ ...layout, diagnostics }), problems };
  } catch (error) {
    return fail(`The wireframe cannot be drawn: ${error instanceof Error ? error.message : error}`);
  }
}

/** Rejects other host names, so a web page cannot reach the server through its own domain. */
function isLocalRequest(request: IncomingMessage): boolean {
  return [host, "localhost"].includes(request.headers.host?.replace(/:\d+$/, "") ?? "");
}

function sendPage(response: ServerResponse, name: string): void {
  const nonce = randomBytes(16).toString("base64");
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "content-security-policy": `default-src 'none'; connect-src 'self'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'`,
  });
  response.end(renderPage(name, nonce));
}

function toEvent(state: PreviewState): string {
  return `data: ${JSON.stringify(state)}\n\n`;
}
