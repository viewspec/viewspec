import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  formatViewLayout,
  formatViewSpec,
  parseViewLayout,
  parseViewSpec,
  validatePair,
} from "./index.js";

function read(path: string): string {
  return readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");
}

describe("agent skill", () => {
  it.each(["viewlayout", "viewspec"])("contains the current %s specification", (name) => {
    const spec = read(`docs/${name}-spec.md`).replace(/^\[한국어\].*\n\n/m, "");
    expect(read(`skills/viewspec/references/${name}.md`)).toBe(spec);
  });

  it("shows a correct, formatted example", () => {
    const skill = read("skills/viewspec/SKILL.md");
    const [layoutSource = "", specSource = ""] = ["vl", "vsp"].map(
      (language) => skill.match(new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\`\`\``))?.[1],
    );
    const layout = parseViewLayout(layoutSource);
    const spec = parseViewSpec(specSource);
    expect(layout.screen).toBe("Loans");
    const pairProblems = validatePair(spec, "loans.vsp", [
      { fileName: "loans.vl", result: layout },
    ]);
    expect([...layout.diagnostics, ...spec.diagnostics, ...pairProblems]).toEqual([]);
    expect(formatViewLayout(layoutSource)).toBe(layoutSource);
    expect(formatViewSpec(specSource)).toBe(specSource);
  });
});
