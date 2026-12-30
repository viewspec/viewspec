import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  draftViewSpec,
  findLayouts,
  formatViewLayout,
  formatViewSpec,
  parseViewLayout,
  parseViewSpec,
  screenFileName,
  validatePair,
  type Diagnostic as Problem,
  type DocumentKind,
  type PairedLayout,
  type ParseResult,
  type Range as ProblemRange,
} from "@viewspec/core";
import {
  CodeActionKind,
  createConnection,
  DiagnosticSeverity,
  DidChangeWatchedFilesNotification,
  InsertTextMode,
  ProposedFeatures,
  ResourceOperationKind,
  TextDocuments,
  TextDocumentSyncKind,
  type ClientCapabilities,
  type CodeAction,
  type Range,
} from "vscode-languageserver/node";
import { TextDocument } from "vscode-languageserver-textdocument";
import { complete } from "./completion.js";
import type { DocumentContext } from "./context.js";
import { hover } from "./hover.js";

/**
 * Serves the Language Server Protocol on standard input and output.
 *
 * @param version - Reported to the editor in `serverInfo`.
 */
export function startLanguageServer(version?: string): void {
  const connection = createConnection(ProposedFeatures.all, process.stdin, process.stdout);
  const documents = new TextDocuments(TextDocument);
  let capabilities: ClientCapabilities = {};

  connection.onInitialize((params) => {
    ({ capabilities } = params);
    return {
      serverInfo: { name: "viewspec", ...(version === undefined ? {} : { version }) },
      capabilities: {
        textDocumentSync: TextDocumentSyncKind.Incremental,
        completionProvider: { triggerCharacters: [" ", '"', "@", "="] },
        hoverProvider: true,
        documentFormattingProvider: true,
        codeActionProvider: {
          codeActionKinds: [CodeActionKind.QuickFix, CodeActionKind.Refactor],
        },
      },
    };
  });

  connection.onInitialized(() => {
    if (capabilities.workspace?.didChangeWatchedFiles?.dynamicRegistration === true) {
      connection.client
        .register(DidChangeWatchedFilesNotification.type, {
          watchers: [{ globPattern: "**/*.vl" }],
        })
        .catch(() => {
          connection.console.warn(
            "The editor does not report changed .vl files. Edit an open .vsp file to check it again.",
          );
        });
    }
  });

  documents.onDidChangeContent(({ document }) => {
    publish(document);
    if (kindOf(document) === "vl") {
      publishSpecs();
    }
  });
  documents.onDidClose(({ document }) => {
    void connection.sendDiagnostics({ uri: document.uri, diagnostics: [] });
    publishSpecs();
  });
  connection.onDidChangeWatchedFiles(publishSpecs);

  connection.onCompletion(({ textDocument, position }) => {
    const context = readContext(textDocument.uri);
    const item = capabilities.textDocument?.completion?.completionItem;
    const modes = item?.insertTextModeSupport?.valueSet ?? [];
    const support = {
      snippets: item?.snippetSupport === true,
      indentation: modes.includes(InsertTextMode.adjustIndentation),
    };
    return context === undefined ? [] : complete(context, position, support);
  });

  connection.onHover(({ textDocument, position }) => {
    const context = readContext(textDocument.uri);
    return context === undefined ? undefined : hover(context, position);
  });

  connection.onDocumentFormatting(({ textDocument }) => {
    const document = documents.get(textDocument.uri);
    if (document === undefined) {
      return [];
    }
    const source = document.getText();
    const newText = kindOf(document) === "vl" ? formatViewLayout(source) : formatViewSpec(source);
    const range = { start: { line: 0, character: 0 }, end: document.positionAt(source.length) };
    return newText === source ? [] : [{ range, newText }];
  });

  connection.onCodeAction(({ textDocument, range, context: { only } }) => {
    const context = readContext(textDocument.uri);
    if (context === undefined) {
      return [];
    }
    const accepts = (kind: string): boolean =>
      only === undefined || only.some((item) => kind === item || kind.startsWith(`${item}.`));
    return [
      ...(accepts(CodeActionKind.QuickFix) ? listFixes(textDocument.uri, context, range) : []),
      ...(accepts(CodeActionKind.Refactor) ? listDrafts(textDocument.uri, context) : []),
    ];
  });

  documents.listen(connection);
  connection.listen();

  function publish(document: TextDocument): void {
    const context = readContext(document.uri);
    if (context !== undefined) {
      void connection.sendDiagnostics({
        uri: document.uri,
        diagnostics: context.problems.map((problem) => toDiagnostic(problem)),
      });
    }
  }

  /** Checks the open spec documents again, because a layout they use may have changed. */
  function publishSpecs(): void {
    for (const document of documents.all()) {
      if (kindOf(document) === "vsp") {
        publish(document);
      }
    }
  }

  function readContext(uri: string): DocumentContext | undefined {
    const document = documents.get(uri);
    if (document === undefined) {
      return undefined;
    }
    const kind = kindOf(document);
    const source = document.getText();
    const result = kind === "vl" ? parseViewLayout(source) : parseViewSpec(source);
    const path = toPath(uri);
    const problems = result.diagnostics;
    if (path === undefined) {
      return { kind, source, result, problems, name: "screen", layouts: [] };
    }
    const name = screenFileName(basename(path));
    if (kind === "vl") {
      return { kind, source, result, problems, name, layouts: [] };
    }
    const layouts = readLayouts(path);
    return {
      kind,
      source,
      result,
      problems: [...problems, ...validatePair(result, basename(path), layouts)],
      name,
      layouts,
    };
  }

  /** Reads the layouts of a spec: the saved ones and the open ones of its folder. */
  function readLayouts(specPath: string): PairedLayout[] {
    const folder = dirname(specPath);
    const realFolder = toRealPath(folder);
    const open = documents.all().flatMap(({ uri }) => {
      const path = toPath(uri);
      return path !== undefined && toRealPath(dirname(path)) === realFolder ? basename(path) : [];
    });
    const saved = listLayouts(folder);
    const savedNames = new Set(saved.map((name) => name.normalize()));
    const unsaved = open.filter((name) => !savedNames.has(name.normalize()));
    const fileNames = new Set([...saved, ...unsaved]);
    return findLayouts(basename(specPath), fileNames).flatMap((fileName) => {
      const result = readLayout(join(folder, fileName));
      return result === undefined ? [] : [{ fileName, result }];
    });
  }

  /** Prefers the open document over the saved file. */
  function readLayout(path: string): ParseResult | undefined {
    if (extname(path) !== ".vl") {
      return undefined;
    }
    const open = findOpen(path);
    if (open !== undefined) {
      return parseViewLayout(open.getText());
    }
    try {
      return statSync(path).isFile() ? parseViewLayout(readFileSync(path, "utf8")) : undefined;
    } catch {
      return undefined;
    }
  }

  function findOpen(path: string): TextDocument | undefined {
    const file = toRealPath(path);
    return documents.all().find(({ uri }) => {
      const openPath = toPath(uri);
      return openPath !== undefined && toRealPath(openPath) === file;
    });
  }

  /** Offers the fixes of the lines in the range, and prefers those the range touches. */
  function listFixes(uri: string, { problems }: DocumentContext, range: Range): CodeAction[] {
    const { start, end } = range;
    const lastLine = end.line > start.line && end.character === 0 ? end.line - 1 : end.line;
    return problems
      .flatMap((problem) => {
        const line = problem.line - 1;
        if (problem.fix === undefined || line < start.line || line > lastLine) {
          return [];
        }
        const { start: from, end: to } = toRange(problem);
        const isTouched =
          (line > start.line || to.character >= start.character) &&
          (line < end.line || from.character <= end.character);
        const fixRange = problem.fix.removesLine
          ? {
              start: { line: problem.fix.line - 1, character: 0 },
              end: { line: problem.fix.line, character: 0 },
            }
          : toRange(problem.fix);
        return [
          {
            title: problem.fix.title,
            kind: CodeActionKind.QuickFix,
            isPreferred: isTouched,
            diagnostics: [toDiagnostic(problem)],
            edit: {
              changes: { [uri]: [{ range: fixRange, newText: problem.fix.text }] },
            },
          },
        ];
      })
      .sort((first, second) => Number(second.isPreferred) - Number(first.isPreferred));
  }

  function listDrafts(uri: string, { kind, name, result }: DocumentContext): CodeAction[] {
    const layoutPath = toPath(uri);
    const canCreateFiles =
      capabilities.workspace?.workspaceEdit?.resourceOperations?.includes(
        ResourceOperationKind.Create,
      ) === true;
    if (kind !== "vl" || layoutPath === undefined || !canCreateFiles) {
      return [];
    }
    const specPath = join(dirname(layoutPath), `${name}.vsp`);
    if (result.diagnostics.length > 0 || existsSync(specPath) || findOpen(specPath) !== undefined) {
      return [];
    }
    const specUri = pathToFileURL(specPath).href;
    const start = { line: 0, character: 0 };
    return [
      {
        title: `Create ${name}.vsp from this layout`,
        kind: CodeActionKind.Refactor,
        edit: {
          documentChanges: [
            { kind: "create", uri: specUri, options: { ignoreIfExists: true } },
            {
              textDocument: { uri: specUri, version: null },
              edits: [
                {
                  range: { start, end: start },
                  newText: draftViewSpec(result),
                },
              ],
            },
          ],
        },
      },
    ];
  }
}

function kindOf({ languageId, uri }: TextDocument): DocumentKind {
  return languageId === "viewspec" || uri.endsWith(".vsp") ? "vsp" : "vl";
}

function toPath(uri: string): string | undefined {
  try {
    return fileURLToPath(uri);
  } catch {
    return undefined;
  }
}

/** Follows links; for a file that is not saved yet, those of its folder. */
function toRealPath(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    const folder = dirname(path);
    return folder === path ? path : join(toRealPath(folder), basename(path));
  }
}

function listLayouts(directory: string): string[] {
  try {
    return readdirSync(directory, { withFileTypes: true })
      .filter((entry) => extname(entry.name) === ".vl" && !entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

function toRange({ line, column, length }: ProblemRange): Range {
  return {
    start: { line: line - 1, character: column - 1 },
    end: { line: line - 1, character: column - 1 + length },
  };
}

function toDiagnostic(problem: Problem) {
  return {
    range: toRange(problem),
    severity:
      problem.severity === "warning" ? DiagnosticSeverity.Warning : DiagnosticSeverity.Error,
    code: problem.code,
    source: "viewspec",
    message: problem.message,
  };
}
