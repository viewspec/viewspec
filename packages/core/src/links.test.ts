import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const fencedCode = /^[ \t>]*(`{3,}|~{3,})[^\n]*$[\s\S]*?(?:^[ \t>]*\1[`~]*[ \t]*$|(?![\s\S]))/gm;
const inlineCode = /(?<!`)(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\1(?!`)/g;
/** Inline links and images, reference definitions, and HTML attributes. */
const linkForms = [
  /\]\(\s*(<[^>\n]*>|(?:[^()\s]|\([^()\s]*\))+)/g,
  /^ {0,3}\[(?!\^)[^\]\n]+\]:\s*(<[^>\n]*>|\S+)/gm,
  /<[a-z][^<>]*?\s(?:href|src)\s*=\s*["']([^"']*)["']/gi,
];

function linksIn(file: string): string[] {
  const text = readFileSync(resolve(root, file), "utf8")
    .replace(fencedCode, "")
    .replace(inlineCode, "");
  return linkForms.flatMap((form) =>
    Array.from(text.matchAll(form), ([, target = ""]) => target.replace(/^<|>$/g, "")),
  );
}

describe("Markdown links", () => {
  it("lead to files and folders that exist", () => {
    const files = execFileSync(
      "git",
      ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "*.md"],
      { cwd: root, encoding: "utf8" },
    )
      .split("\0")
      .filter((file) => file && existsSync(resolve(root, file)));
    const links = files.flatMap((file) =>
      linksIn(file)
        .filter((target) => !/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(target))
        .map((target) => ({ file, target })),
    );
    expect(files).toContain("README.md");
    expect(links).not.toEqual([]);

    const broken = links.filter(({ file, target }) => {
      const path = decodeURIComponent(target.replace(/[?#].*$/, ""));
      const from = path.startsWith("/") ? root : resolve(root, dirname(file));
      return !existsSync(resolve(from, `./${path}`));
    });
    expect(broken.map(({ file, target }) => `${file}: ${target}`)).toEqual([]);
  });
});
