import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, expect } from "vitest";

const root = fileURLToPath(new URL("../..", import.meta.url));
const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));

export interface Linted {
  stdout: string;
}

interface SampleSet {
  parent: string;
  files: Record<string, string>;
  result?: Linted;
}

function lintSets(sets: SampleSet[], args: string[]) {
  const directories: string[] = [];
  try {
    const placed = sets.map((set) => {
      const directory = mkdtempSync(join(root, set.parent, ".lint-snippet-"));
      directories.push(directory);
      const paths = Object.entries(set.files).map(([filename, source]) => {
        const file = join(directory, filename);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, source);
        return relative(root, file);
      });
      return { set, prefix: `${relative(root, directory)}/`, paths };
    });
    const result = spawnSync(
      process.execPath,
      [oxlint, "--format", "unix", ...args, ...placed.flatMap(({ paths }) => paths)],
      { cwd: root, encoding: "utf8" },
    );
    if (result.error) throw result.error;
    expect(result.stderr).toBe("");
    const diagnostics = result.stdout
      .split("\n")
      .filter((line) => line !== "" && !/^\d+ problems?$/.test(line));
    const owners = (line: string) => placed.filter(({ prefix }) => line.startsWith(prefix));
    expect(
      diagnostics.filter((line) => owners(line).length !== 1),
      "every diagnostic names a file in exactly one sample set",
    ).toEqual([]);
    expect(result.status, result.stdout).toBe(diagnostics.length > 0 ? 1 : 0);
    for (const { set, prefix } of placed) {
      set.result = { stdout: diagnostics.filter((line) => line.startsWith(prefix)).join("\n") };
    }
  } finally {
    for (const directory of directories) rmSync(directory, { recursive: true, force: true });
  }
}

export function lintSamples(args: string[] = []) {
  const sets: SampleSet[] = [];
  beforeAll(() => lintSets(sets, args));
  const add = (set: SampleSet) => {
    sets.push(set);
    return (): Linted => {
      if (!set.result) throw new Error("Read lint samples inside a test, after beforeAll ran.");
      return set.result;
    };
  };
  return {
    root: (source: string, filename = "example.spec.ts") =>
      add({ parent: ".", files: { [filename]: source } }),
    apps: (files: Record<string, string>) => add({ parent: "apps", files }),
    packages: (files: Record<string, string>) => add({ parent: "packages", files }),
  };
}

export function lintRepositoryFiles(files: string[]) {
  let diagnostics: string[] | undefined;
  beforeAll(() => {
    const config = JSON.parse(readFileSync(join(root, ".oxlintrc.json"), "utf8")) as {
      options?: Record<string, unknown>;
    };
    // Type-aware rules build a TypeScript program for each file's project, which costs seconds
    // per linter start. `pnpm lint` runs them on these same files, so this check runs
    // .oxlintrc.json with only them turned off. The config sits at the root because its plugin
    // paths and file globs are relative to where it is.
    const narrowed = join(root, `.lint-snippet-${randomUUID()}.json`);
    try {
      writeFileSync(
        narrowed,
        JSON.stringify({ ...config, options: { ...config.options, typeAware: false } }),
      );
      const result = spawnSync(
        process.execPath,
        [
          oxlint,
          "--config",
          relative(root, narrowed),
          "--disable-nested-config",
          "--format",
          "unix",
          ...files.filter((file) => existsSync(join(root, file))),
        ],
        { cwd: root, encoding: "utf8" },
      );
      if (result.error) throw result.error;
      expect(result.stderr).toBe("");
      diagnostics = result.stdout
        .split("\n")
        .filter((line) => line !== "" && !/^\d+ problems?$/.test(line));
      expect(
        diagnostics.filter((line) => !files.some((file) => line.startsWith(`${file}:`))),
        "every diagnostic names a linted file",
      ).toEqual([]);
      expect(result.status, result.stdout).toBe(diagnostics.length > 0 ? 1 : 0);
    } finally {
      rmSync(narrowed, { force: true });
    }
  });
  return (file: string) => {
    if (!diagnostics) throw new Error("Read linted files inside a test, after beforeAll ran.");
    expect(existsSync(join(root, file)), `${file} exists`).toBe(true);
    return diagnostics.filter((line) => line.startsWith(`${file}:`));
  };
}

export function expectRuleErrors(result: Linted, rule: string, lines: number[]) {
  const diagnostics = result.stdout
    .split("\n")
    .filter((line) => line.endsWith(`[Error/test-rules(${rule})]`));
  expect(diagnostics, result.stdout).toHaveLength(lines.length);
  for (const line of lines) {
    expect(result.stdout).toMatch(
      new RegExp(`example\\.spec\\.tsx?:${line}:\\d+: .*\\[Error/test-rules\\(${rule}\\)\\]`),
    );
  }
}
