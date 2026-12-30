import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { keywords, stepNames } from "@viewspec/core";

const packageRoot = resolve(fileURLToPath(new URL("../", import.meta.url)));

interface Rule {
  name?: string;
  match?: string;
  begin?: string;
  beginCaptures?: Record<string, { name: string }>;
  patterns?: Rule[];
}

function readGrammar(name: string): {
  fileTypes: string[];
  patterns: Rule[];
  scopeName: string;
} {
  return JSON.parse(readFileSync(resolve(packageRoot, "syntaxes", name), "utf8")) as {
    fileTypes: string[];
    patterns: Rule[];
    scopeName: string;
  };
}

describe("TextMate grammars", () => {
  it("registers ViewLayout files", () => {
    const grammar = readGrammar("viewlayout.tmLanguage.json");

    expect(grammar.scopeName).toBe("source.viewlayout");
    expect(grammar.fileTypes).toContain("vl");
    expect(grammar.patterns.length).toBeGreaterThan(0);
  });

  it("registers ViewSpec files", () => {
    const grammar = readGrammar("viewspec.tmLanguage.json");

    expect(grammar.scopeName).toBe("source.viewspec");
    expect(grammar.fileTypes).toContain("vsp");
    expect(grammar.patterns.length).toBeGreaterThan(0);
  });

  it("highlights every ViewSpec keyword", () => {
    const patterns = readGrammar("viewspec.tmLanguage.json").patterns.flatMap(({ match, begin }) =>
      [match ?? begin ?? ""].map((pattern) => new RegExp(pattern)),
    );
    const missing = keywords.filter(({ name, example }) => {
      const line = example.split("\n")[0] ?? "";
      return !patterns.some((pattern) => pattern.exec(line)?.[0].trim().startsWith(name));
    });
    expect(missing.map(({ name }) => name)).toEqual([]);
  });

  it("gives steps their own color and colors an unknown first word as a comment", () => {
    for (const step of stepNames.filter((name) => name !== "do")) {
      expect(scopesOf(`  ${step} goal`)).toEqual({
        [step]: "support.function.step.viewspec",
        goal: "variable.other.property.viewspec",
      });
    }
    for (const line of [
      'opne "Menu"',
      "copy the address",
      "message the team",
      "email the receipt",
      '"Saved" appears',
      "done copying",
    ]) {
      expect(Object.values(scopesOf(`  ${line}`))[0]).toBe("comment.line.description.viewspec");
    }
  });

  it("colors a uses line as an unknown one", () => {
    expect(Object.values(scopesOf('uses "./login.vl"'))[0]).toBe(
      "comment.line.description.viewspec",
    );
  });

  it("colors do as a step and the words after it as a description", () => {
    expect(scopesOf("  do copy the code")).toEqual({
      do: "support.function.step.viewspec",
      "copy the code": "comment.line.description.viewspec",
    });
    expect(scopesOf('  do mark the row in "Rows"')).toMatchObject({
      do: "support.function.step.viewspec",
      "mark the row in": "comment.line.description.viewspec",
      '"Rows"': "string.quoted.double.viewspec",
    });
  });

  it("gives values a color in the lines that name them", () => {
    const value = "variable.other.property.viewspec";
    expect(scopesOf('show goal in "350"')).toMatchObject({ goal: value });
    expect(scopesOf('show "None" when isOpen is true')).toMatchObject({ isOpen: value });
    expect(scopesOf('when "A" comes into view')).toEqual({
      when: "keyword.control.viewspec",
      '"A"': "string.quoted.double.viewspec",
      "comes into view": "keyword.control.viewspec",
    });
    expect(scopesOf("      match password")).toMatchObject({ password: value });
  });

  it("colors the lines that start without the user", () => {
    const keyword = "keyword.control.viewspec";
    for (const phrase of ["the screen opens", "the screen closes"]) {
      expect(scopesOf(`when ${phrase}`)).toEqual({ when: keyword, [phrase]: keyword });
    }
    expect(scopesOf("when Trips becomes empty")).toEqual({
      when: keyword,
      Trips: "entity.name.type.viewspec",
      "becomes empty": keyword,
    });
    expect(scopesOf("when isDriving becomes not empty")).toEqual({
      when: keyword,
      isDriving: "variable.other.property.viewspec",
      "becomes not empty": keyword,
    });
  });

  it("colors the lines that say when something cannot be used", () => {
    const keyword = "keyword.control.viewspec";
    const string = "string.quoted.double.viewspec";
    const value = "variable.other.property.viewspec";
    expect(scopesOf('disable "Search" when isDriving is true')).toEqual({
      disable: keyword,
      '"Search"': string,
      when: keyword,
      isDriving: value,
      "is true": keyword,
    });
    expect(scopesOf('disable "Clear" when Trips is not empty')).toEqual({
      disable: keyword,
      '"Clear"': string,
      when: keyword,
      Trips: "entity.name.type.viewspec",
      "is not empty": keyword,
    });
  });

  it("colors the lines that are narrowed with in", () => {
    const keyword = "keyword.control.viewspec";
    const string = "string.quoted.double.viewspec";
    expect(scopesOf('when "Cancel" in "Delete order" is pressed')).toEqual({
      when: keyword,
      '"Cancel"': string,
      in: keyword,
      '"Delete order"': string,
      "is pressed": keyword,
    });
    expect(scopesOf('when Button "Close" or "Back" in "Edit order" is pressed')).toEqual({
      when: keyword,
      Button: "entity.name.type.viewspec",
      '"Close"': string,
      or: keyword,
      '"Back"': string,
      in: keyword,
      '"Edit order"': string,
      "is pressed": keyword,
    });
    expect(scopesOf('disable "Save" in "Order form" when isSaving is true')).toEqual({
      disable: keyword,
      '"Save"': string,
      in: keyword,
      '"Order form"': string,
      when: keyword,
      isSaving: "variable.other.property.viewspec",
      "is true": keyword,
    });
  });
});

/** Reads the scope of each colored part of a line, the way an editor applies the rules. */
function scopesOf(line: string): Record<string, string | undefined> {
  const { patterns } = readGrammar("viewspec.tmLanguage.json");
  const scopes: Record<string, string | undefined> = {};
  let rules = patterns;
  let rest = 0;
  while (rest < line.length) {
    const [next] = rules
      .flatMap((rule) => {
        const pattern = new RegExp(rule.match ?? rule.begin ?? "", "g");
        pattern.lastIndex = rest;
        const match = pattern.exec(line);
        return match === null ? [] : { rule, match };
      })
      .toSorted((a, b) => a.match.index - b.match.index);
    if (next === undefined) {
      return scopes;
    }
    const { rule, match } = next;
    const isString = rule.begin === '"';
    const text = isString ? line.slice(match.index).match(/"[^"]*"?/)?.[0] : match[0];
    scopes[(text ?? "").trim() || line.trim()] = rule.name ?? rule.beginCaptures?.["1"]?.name;
    rest = match.index + Math.max(text?.length ?? 0, 1);
    if (rule.begin !== undefined && !isString) {
      rules = rule.patterns ?? [];
    }
  }
  return scopes;
}
