import { existsSync, globSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  elements,
  findLayouts,
  formatViewLayout,
  formatViewSpec,
  listTexts,
  parseViewLayout,
  parseViewSpec,
  readWhen,
  validatePair,
  walkNodes,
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

describe("the example with two layouts", () => {
  const orders = fileURLToPath(new URL("../../../examples/orders/", import.meta.url));
  const read = (file: string) => readFileSync(resolve(orders, file), "utf8");
  const pair = () => {
    const spec = parseViewSpec(read("orders.vsp"));
    const layouts = findLayouts("orders.vsp", readdirSync(orders)).map((fileName) => ({
      fileName,
      result: parseViewLayout(read(fileName)),
    }));
    return { spec, layouts };
  };

  it("has a desktop layout, a mobile layout, and one spec that pairs with both", () => {
    expect(globSync("*.{vl,vsp}", { cwd: orders }).toSorted()).toEqual([
      "orders.mobile.vl",
      "orders.vl",
      "orders.vsp",
    ]);
    expect(pair().layouts.map(({ fileName }) => fileName)).toEqual([
      "orders.vl",
      "orders.mobile.vl",
    ]);
  });

  it("has no mistake or warning", () => {
    const { spec, layouts } = pair();
    expect([
      ...layouts.flatMap(({ result }) => result.diagnostics),
      ...spec.diagnostics,
      ...validatePair(spec, "orders.vsp", layouts),
    ]).toEqual([]);
  });

  it("is formatted", () => {
    for (const file of ["orders.vl", "orders.mobile.vl"]) {
      expect(formatViewLayout(read(file))).toBe(read(file));
    }
    expect(formatViewSpec(read("orders.vsp"))).toBe(read("orders.vsp"));
  });

  it("names something that only one of the layouts has", () => {
    const { spec, layouts } = pair();
    const named: string[] = [];
    walkNodes(spec.nodes, (node) => {
      const tokens =
        node.keyword === "when"
          ? readWhen(node).labels
          : ["open", "disable"].includes(node.keyword)
            ? node.tokens.slice(0, 1)
            : [];
      named.push(...tokens.flatMap(({ quoted }) => quoted ?? []));
    });
    const names = elements.map(({ name }) => name);
    const [first = [], second = []] = layouts.map(({ result }) => listTexts(result, names));
    expect(named.filter((text) => first.includes(text) !== second.includes(text))).not.toEqual([]);
  });
});
