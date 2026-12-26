import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "rolldown";

/**
 * Writes the licenses of the bundled packages next to the code, as they
 * require. Dependencies count as well, because some packages contain theirs.
 */
const licenses = {
  name: "licenses",
  generateBundle(_options, bundle) {
    const folders = new Set(
      Object.values(bundle)
        .flatMap((file) => (file.type === "chunk" ? file.moduleIds : []))
        .flatMap((id) => id.match(/^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+/)?.[0] ?? []),
    );
    const notices = new Set();
    for (const folder of folders) {
      const manifest = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
      const file = readdirSync(folder).find((entry) => /^licen[cs]e/i.test(entry));
      if (file === undefined) {
        this.error(`${manifest.name} has no license file.`);
      }
      const text = readFileSync(join(folder, file), "utf8").trim();
      notices.add(`${manifest.name} ${manifest.version}\n\n${text}\n`);
      const siblings = folder.slice(0, -manifest.name.length);
      for (const name of Object.keys(manifest.dependencies ?? {})) {
        folders.add(realpathSync(join(siblings, name)));
      }
    }
    this.emitFile({
      type: "asset",
      fileName: "THIRD_PARTY_LICENSES.txt",
      source: [...notices].toSorted().join(`\n${"-".repeat(72)}\n\n`),
    });
  },
};

export default defineConfig({
  input: { extension: "src/extension.ts", server: "src/server.ts" },
  platform: "node",
  external: ["vscode"],
  plugins: [licenses],
  output: {
    dir: "dist",
    format: "cjs",
    entryFileNames: "[name].cjs",
    chunkFileNames: "[name].cjs",
    cleanDir: true,
    minify: true,
  },
});
