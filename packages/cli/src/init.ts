import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import {
  draftViewSpec,
  findLayouts,
  layoutTemplates,
  parseViewLayout,
  parseViewSpec,
  screenFileName,
  toScreenName,
} from "@viewspec/core";

/**
 * Creates the documents of a screen and returns their paths. A layout that
 * already exists is kept, and only the spec is written for it. A name such as
 * `orders.mobile` adds a layout to the screen `orders`, and keeps a spec that
 * already exists. Nothing is ever overwritten.
 */
export function createScreen(name: string, templateName?: string): string[] {
  const path = name.replace(/\.(?:vl|vsp)$/, "");
  if (/(?:^|[\\/])(?:\.[^\\/]*)?$/.test(path) || path.endsWith(".")) {
    throw new Error(`"${name}" does not name a screen. Use a name such as screens/login.`);
  }
  const layoutPath = `${path}.vl`;
  const fileName = basename(path);
  const screenName = screenFileName(fileName);
  const isAnotherLayout = screenName !== fileName;
  const specPath = `${path.slice(0, path.length - fileName.length)}${screenName}.vsp`;
  const hasLayout = exists(layoutPath);
  const hasSpec = exists(specPath);
  if (hasSpec && !isAnotherLayout) {
    throw new Error(`${specPath} already exists.`);
  }
  if (hasSpec && hasLayout) {
    throw new Error(`${layoutPath} already exists.`);
  }
  if (hasLayout && templateName !== undefined) {
    throw new Error(`${layoutPath} already exists. Leave out --template to write a spec for it.`);
  }

  const source = hasLayout
    ? readFileSync(layoutPath, "utf8")
    : findTemplate(templateName).write(readScreen(specPath, hasSpec) ?? toScreenName(screenName));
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
  if (!hasSpec) {
    writeFileSync(specPath, draftViewSpec(layout), { flag: "wx" });
    created.push(specPath);
  }
  return created;
}

/** The screen name of the spec, or else of the first layout that the screen already has. */
function readScreen(specPath: string, hasSpec: boolean): string | undefined {
  const specScreen = hasSpec ? parseViewSpec(readFileSync(specPath, "utf8")).screen : undefined;
  if (specScreen) {
    return specScreen;
  }
  const folder = dirname(specPath);
  if (!exists(folder)) {
    return undefined;
  }
  return findLayouts(basename(specPath), readdirSync(folder))
    .map((fileName) => join(folder, fileName))
    .filter((path) => existsSync(path) && statSync(path).isFile())
    .map((path) => parseViewLayout(readFileSync(path, "utf8")).screen)
    .find(Boolean);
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
