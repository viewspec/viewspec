import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { parseViewLayout, parseViewSpec } from "@viewspec/core";
import { describe, expect, it } from "vitest";
import { renderWireframe } from "./index.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));

function blocks(readme: string, language: string): string[] {
  const text = readFileSync(resolve(root, readme), "utf8");
  return [...text.matchAll(new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\`\`\``, "g"))].map(
    ([, code = ""]) => code,
  );
}

describe.each(["README.md", "docs/ko/README.md"])("%s", (readme) => {
  it("shows the wireframes of its layouts", async () => {
    const layouts = blocks(readme, "vl");
    expect(layouts).toHaveLength(3);
    for (const source of layouts) {
      const name =
        source
          .match(/^screen "(.+)"/)?.[1]
          ?.toLowerCase()
          .replaceAll(" ", "-") ?? "";
      expect(readFileSync(resolve(root, readme), "utf8")).toContain(`images/${name}.svg`);
      await expect(renderWireframe(parseViewLayout(source))).toMatchFileSnapshot(
        resolve(root, `docs/images/${name}.svg`),
      );
    }
  });

  it("contains a correct spec", () => {
    const [source = ""] = blocks(readme, "vsp");
    expect(parseViewSpec(source).diagnostics).toEqual([]);
  });
});
