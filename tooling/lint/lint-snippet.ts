import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";

const root = fileURLToPath(new URL("../..", import.meta.url));
const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));

function lintSnippets(snippets: Record<string, string>, parent: string, args: string[] = []) {
  const directory = mkdtempSync(join(root, parent, ".lint-snippet-"));
  try {
    const files = Object.entries(snippets).map(([filename, source]) => {
      const file = join(directory, filename);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, source);
      return file;
    });
    const result = spawnSync(process.execPath, [oxlint, "--format", "unix", ...args, ...files], {
      cwd: root,
      encoding: "utf8",
    });
    if (result.error) throw result.error;
    expect(result.stderr).toBe("");
    return result;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function lintSnippet(source: string, filename = "example.spec.ts") {
  return lintSnippets({ [filename]: source }, ".");
}

export function lintAppSnippets(snippets: Record<string, string>, args?: string[]) {
  return lintSnippets(snippets, "apps", args);
}

export function lintPackageSnippets(snippets: Record<string, string>) {
  return lintSnippets(snippets, "packages");
}

export function expectRuleErrors(
  result: ReturnType<typeof lintSnippet>,
  rule: string,
  lines: number[],
) {
  expect(result.status, result.stdout).toBe(1);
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
