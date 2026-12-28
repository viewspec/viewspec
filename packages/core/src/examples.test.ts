import { existsSync, globSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  formatViewLayout,
  formatViewSpec,
  parseViewLayout,
  parseViewSpec,
  validatePair,
} from "./index.js";

const root = fileURLToPath(new URL("../../../examples/shadcn/", import.meta.url));
const inventory = JSON.parse(readFileSync(resolve(root, "inventory.json"), "utf8")) as {
  components: string[];
  homeCards: string[];
};
const documents = [...new Set([...inventory.components, ...inventory.homeCards])];

describe("shadcn/ui examples", () => {
  it("lists all 66 components and 16 home page cards", () => {
    expect(new Set(inventory.components).size).toBe(66);
    expect(new Set(inventory.homeCards).size).toBe(16);
  });

  it("has no document outside the inventory", () => {
    const files = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(vl|vsp)$/.test(file))
      .map((file) => file.replaceAll("\\", "/"));
    expect(files.toSorted()).toEqual(
      documents.flatMap((path) => [`${path}.vl`, `${path}.vsp`]).toSorted(),
    );
  });

  it.each(documents)("%s is a valid, formatted pair", (path) => {
    const layoutPath = resolve(root, `${path}.vl`);
    const specPath = resolve(root, `${path}.vsp`);
    expect(existsSync(layoutPath) && existsSync(specPath)).toBe(true);

    const layoutSource = readFileSync(layoutPath, "utf8");
    const specSource = readFileSync(specPath, "utf8");
    const layout = parseViewLayout(layoutSource);
    const spec = parseViewSpec(specSource);

    expect(specSource).not.toMatch(/^uses\b/m);
    expect(spec.screen).toBe(layout.screen);
    const pairErrors = validatePair(spec, basename(specPath), [
      { fileName: basename(layoutPath), result: layout },
    ]).filter(({ code }) => code !== "vsp.button.unused");
    expect([...layout.diagnostics, ...spec.diagnostics, ...pairErrors]).toEqual([]);
    expect(formatViewLayout(layoutSource)).toBe(layoutSource);
    expect(formatViewSpec(specSource)).toBe(specSource);
  });
});

describe("pattern examples", () => {
  const patterns = fileURLToPath(new URL("../../../examples/patterns/", import.meta.url));
  const layouts = globSync("*.vl", { cwd: patterns });

  it("introduces all ten in the README", () => {
    const readme = readFileSync(resolve(patterns, "README.md"), "utf8");
    expect(layouts).toHaveLength(10);
    expect(layouts.filter((path) => !readme.includes(`(${path})`))).toEqual([]);
  });

  it.each(layouts)("%s has a spec and no mistake or warning", (path) => {
    const layout = parseViewLayout(readFileSync(resolve(patterns, path), "utf8"));
    const specName = path.replace(".vl", ".vsp");
    const specSource = readFileSync(resolve(patterns, specName), "utf8");
    const spec = parseViewSpec(specSource);
    expect(specSource).not.toMatch(/^uses\b/m);
    expect(spec.screen).toBe(layout.screen);
    const pairProblems = validatePair(spec, specName, [{ fileName: path, result: layout }]);
    expect([...layout.diagnostics, ...spec.diagnostics, ...pairProblems]).toEqual([]);
  });
});
