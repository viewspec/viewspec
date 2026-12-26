import type { ExtensionContext } from "vscode";
import { LanguageClient, TransportKind } from "vscode-languageclient/node";

let client: LanguageClient | undefined;

/** Starts the bundled language server, so nothing else has to be installed. */
export async function activate(context: ExtensionContext): Promise<void> {
  client = new LanguageClient(
    "viewspec",
    "ViewSpec",
    { module: context.asAbsolutePath("dist/server.cjs"), transport: TransportKind.stdio },
    {
      documentSelector: ["viewlayout", "viewspec"].flatMap((language) => [
        { language, scheme: "file" },
        { language, scheme: "untitled" },
      ]),
    },
  );
  await client.start();
}

export async function deactivate(): Promise<void> {
  await client?.stop();
}
