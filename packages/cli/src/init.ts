import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { draftViewSpec, layoutTemplates, parseViewLayout, toScreenName } from "@viewspec/core";

/**
 * Creates the documents of a screen and returns their paths. A layout that
 * already exists is kept, and only the spec is written for it. Nothing is ever
 * overwritten.
 */
export function createScreen(name: string, templateName?: string): string[] {
  const path = name.replace(/\.(?:vl|vsp)$/, "");
  if (/(?:^|[\\/])\.{0,2}$/.test(path)) {
    throw new Error(`"${name}" does not name a screen. Use a name such as screens/login.`);
  }
  const layoutPath = `${path}.vl`;
  const specPath = `${path}.vsp`;
  const hasLayout = exists(layoutPath);
  if (exists(specPath)) {
    throw new Error(`${specPath} already exists.`);
  }
  if (hasLayout && templateName !== undefined) {
    throw new Error(`${layoutPath} already exists. Leave out --template to write a spec for it.`);
  }

  const source = hasLayout
    ? readFileSync(layoutPath, "utf8")
    : findTemplate(templateName).write(toScreenName(basename(path)));
  const layout = parseViewLayout(source);
  if (layout.diagnostics.length > 0) {
    throw new Error(`${layoutPath} has problems. Run viewspec check ${layoutPath} first.`);
  }

  const created: string[] = [];
  if (!hasLayout) {
    mkdirSync(dirname(layoutPath), { recursive: true });
    writeFileSync(layoutPath, source, { flag: "wx" });
    created.push(layoutPath);
  }
  writeFileSync(specPath, draftViewSpec(layout, `./${basename(layoutPath)}`), { flag: "wx" });
  return [...created, specPath];
}

/** Counts a link as a file even when its target is missing. */
function exists(path: string): boolean {
  return lstatSync(path, { throwIfNoEntry: false }) !== undefined;
}

function findTemplate(name = layoutTemplates[0]?.name) {
  const template = layoutTemplates.find((item) => item.name === name);
  if (template === undefined) {
    const names = layoutTemplates.map((item) => item.name).join(", ");
    throw new Error(`Unknown template: ${name}. Use one of: ${names}.`);
  }
  return template;
}
