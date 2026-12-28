#!/usr/bin/env node

import {
  existsSync,
  globSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  findLayouts,
  formatViewLayout,
  formatViewSpec,
  layoutTemplates,
  parseViewLayout,
  parseViewSpec,
  screenFileName,
  validatePair,
  type Diagnostic,
  type ParseResult,
} from "@viewspec/core";
import { startLanguageServer } from "@viewspec/language-server";
import { createScreen } from "./init.js";
import { startPreview } from "./preview.js";

interface LoadedDocument {
  path: string;
  source: string;
  result: ParseResult;
}

const documentExtensions: ReadonlySet<string> = new Set([".vl", ".vsp"]);

const args = process.argv.slice(2);
const command = args[0];

if (command === "check") {
  process.exitCode = runCheck(args.slice(1));
} else if (command === "format") {
  process.exitCode = runFormat(args.slice(1));
} else if (command === "preview") {
  process.exitCode = await runPreview(args.slice(1));
} else if (command === "init") {
  process.exitCode = runInit(args.slice(1));
} else if (command === "lsp") {
  startLanguageServer(readVersion());
} else if (command === "--version" && args.length === 1) {
  console.log(readVersion());
} else {
  printUsage();
  process.exitCode = 1;
}

function readVersion(): string {
  const { version } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { version: string };
  return version;
}

function runCheck(patterns: string[]): number {
  const { files, complete } = expandPatterns(patterns.filter((arg) => !arg.startsWith("--")));
  const documents = files.map(loadDocument).filter((document) => document !== undefined);
  let diagnostics = documents.flatMap((document) =>
    document.result.diagnostics.map((diagnostic) => ({ ...diagnostic, file: document.path })),
  );

  const pairs = checkPairs(documents);
  diagnostics = diagnostics.concat(pairs.diagnostics);
  for (const line of pairs.lines) {
    console.log(line);
  }

  for (const diagnostic of diagnostics) {
    console.error(
      `${diagnostic.file}:${diagnostic.line}:${diagnostic.column} ${diagnostic.severity === undefined ? "" : `${diagnostic.severity} `}${diagnostic.code} ${diagnostic.message}`,
    );
  }

  return complete && diagnostics.every(({ severity }) => severity === "warning") ? 0 : 1;
}

function runFormat(patterns: string[]): number {
  const write = patterns.includes("--write");
  const check = patterns.includes("--check");
  const { files, complete } = expandPatterns(patterns.filter((arg) => !arg.startsWith("--")));
  let changed = 0;

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const formatted = formatSource(file, source);
    if (formatted !== source) {
      changed += 1;
      if (write) {
        writeFileSync(file, formatted);
      } else {
        console.log(file);
      }
    }
  }

  if (check && changed > 0) {
    return 1;
  }
  return complete ? 0 : 1;
}

async function runPreview(argv: string[]): Promise<number> {
  const { file, port } = readPreviewArguments(argv);
  if (file === undefined || port === undefined) {
    printUsage();
    return 1;
  }
  if (extname(file) !== ".vl") {
    console.error(`preview draws .vl files, but got: ${file}`);
    return 1;
  }
  if (!isFile(file)) {
    console.error(`No files matched: ${file}`);
    return 1;
  }
  try {
    console.log(`Preview of ${file}: ${await startPreview(resolve(file), port)}`);
    return 0;
  } catch (error) {
    console.error(`Cannot start the preview: ${error instanceof Error ? error.message : error}`);
    return 1;
  }
}

function runInit(argv: string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      options: { template: { type: "string" } },
      allowPositionals: true,
    });
    const [name, ...rest] = positionals;
    if (name === undefined || rest.length > 0) {
      printUsage();
      return 1;
    }
    for (const path of createScreen(name, values.template)) {
      console.log(`Created ${path}`);
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return 1;
  }
}

function readPreviewArguments(argv: string[]): { file?: string; port?: number } {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      options: { port: { type: "string", default: "0" } },
      allowPositionals: true,
    });
    const [file, ...rest] = positionals;
    const port = Number(values.port);
    const isPort = /^\d+$/.test(values.port) && port <= 65_535;
    return file === undefined || rest.length > 0 || !isPort ? {} : { file, port };
  } catch {
    return {};
  }
}

function loadDocument(path: string): LoadedDocument | undefined {
  const source = readFileSync(path, "utf8");
  const extension = extname(path);
  if (extension === ".vl") {
    return { path, source, result: parseViewLayout(source) };
  }
  if (extension === ".vsp") {
    return { path, source, result: parseViewSpec(source) };
  }
  return undefined;
}

/** Checks each spec against its layouts, and says which files of a screen belong together. */
function checkPairs(documents: LoadedDocument[]): {
  diagnostics: Array<Diagnostic & { file: string }>;
  lines: string[];
} {
  const layouts = new Map(documents.map((document) => [document.path, document.result]));
  const diagnostics: Array<Diagnostic & { file: string }> = [];
  const lines: string[] = [];
  const folders = new Map<string, string[]>();
  const listFolder = (folder: string): string[] => {
    const names = folders.get(folder) ?? readdirSync(folder);
    folders.set(folder, names);
    return names;
  };
  for (const { path: documentPath, result: document } of documents) {
    const folder = dirname(documentPath);
    const documentName = basename(documentPath);
    const shownPath = relative(process.cwd(), documentPath);
    const specName = `${screenFileName(documentName)}.vsp`;
    if (document.kind !== "vsp") {
      if (!listFolder(folder).some((name) => name.normalize() === specName.normalize())) {
        lines.push(`${shownPath}: no .vsp`);
      }
      continue;
    }
    const paired = findLayouts(documentName, listFolder(folder)).flatMap((fileName) => {
      const path = join(folder, fileName);
      const result = layouts.get(path) ?? readLayout(path);
      return result === undefined ? [] : [{ fileName, result }];
    });
    if (documentName === specName && paired.length > 0) {
      lines.push(`${shownPath}: ${paired.map(({ fileName }) => fileName).join(", ")}`);
    }
    diagnostics.push(
      ...validatePair(document, documentName, paired).map((diagnostic) => ({
        ...diagnostic,
        file: documentPath,
      })),
    );
  }
  return { diagnostics, lines };
}

function readLayout(path: string): ParseResult | undefined {
  return isFile(path) ? parseViewLayout(readFileSync(path, "utf8")) : undefined;
}

function formatSource(path: string, source: string): string {
  const extension = extname(path);
  if (extension === ".vl") {
    return formatViewLayout(source);
  }
  if (extension === ".vsp") {
    return formatViewSpec(source);
  }
  return source;
}

function expandPatterns(patterns: string[]): { files: string[]; complete: boolean } {
  if (patterns.length === 0) {
    printUsage();
    return { files: [], complete: false };
  }
  const files = new Set<string>();
  let complete = true;
  for (const pattern of patterns) {
    const matches = expandPattern(pattern);
    if (matches.length === 0) {
      console.error(`No files matched: ${pattern}`);
      complete = false;
    }
    for (const file of matches) {
      files.add(join(realpathSync(dirname(file)), basename(file)));
    }
  }
  return { files: [...files].sort(), complete };
}

function expandPattern(pattern: string): string[] {
  const isNamed = pattern.split(/[\\/{},()|]/).includes("node_modules");
  const matches = isFile(pattern)
    ? [pattern]
    : globSync(pattern, {
        followSymlinks: true,
        exclude: (name) => basename(name) === "node_modules" && !isNamed,
      });
  return matches.filter((path) => documentExtensions.has(extname(path)) && isFile(path));
}

/** A link whose target is missing is not a file. */
function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

function printUsage(): void {
  console.error(`Usage: viewspec <command>

  check <files...>                       Report mistakes in .vl and .vsp files
  format <files...> [--write|--check]    List or fix files that are not formatted
  preview <file.vl> [--port <number>]    Show the wireframe in a browser, updated on save
  init <name> [--template <template>]    Create <name>.vl and a first <name>.vsp for it
  lsp                                    Start the language server for an editor
  --version                              Print the version

Templates: ${layoutTemplates.map(({ name }) => name).join(", ")}`);
}
