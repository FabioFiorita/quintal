import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { testLinesPerCodeLine } from "./test-size-limits.ts";

export interface SourceFile {
  path: string;
  lines: number;
}

const whatToDelete = `Delete tests that no real bug would fail, starting with the ones you just added:
- a rule already tested in a lower layer: contracts first, then the server, then the client, then a screen
- a second test or table row that takes the same path as another
- a check that a screen, label or icon shows, or how it is worded or laid out
- what a type, a schema or a library already guarantees, and constants
Keep the ones about sign-in, permissions, payments, saved data, sync, reminders and doses.
Don't squeeze tests into fewer lines, and don't raise the limit in tooling/checks/test-size-limits.ts. Only a PR that moves code to another package sets the two limits again.`;

const generated = /\.gen\.|\.d\.ts$|\/shadcn\/|\/locales\//;
const packagePath = /^(apps\/[^/]+\/[^/]+|packages\/[^/]+|tooling\/studio|tooling)\/(.+)$/;

export function testSizeProblems(
  files: readonly SourceFile[],
  limits: Readonly<Record<string, number>>,
) {
  const packages = new Map<string, { code: number; tests: SourceFile[] }>();
  for (const file of files) {
    const [, name, inside] = packagePath.exec(file.path) ?? [];
    if (!name || !inside || generated.test(file.path)) continue;
    const size = packages.get(name) ?? { code: 0, tests: [] };
    if (/\.spec\.|testing/.test(inside)) size.tests.push(file);
    else size.code += file.lines;
    packages.set(name, size);
  }
  const problems = [...packages].flatMap(([name, { code, tests }]) => {
    const limit = limits[name] ?? 0.5;
    const written = tests.reduce((total, { lines }) => total + lines, 0);
    const allowed = Math.floor(code * limit);
    if (written <= allowed) return [];
    const largest = [...tests].sort((a, b) => b.lines - a.lines).slice(0, 5);
    return `${name} has ${written} lines of tests for ${code} lines of code, ${written - allowed} more than its limit of ${limit} per line. Its largest test files: ${largest.map(({ path, lines }) => `${path} (${lines})`).join(", ")}.`;
  });
  return problems.length > 0 ? [...problems, whatToDelete] : [];
}

if (import.meta.main) {
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", "packages", "tooling"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => /\.(tsx?|mjs|astro)$/.test(path) && existsSync(path))
    .map((path) => ({ path, lines: readFileSync(path, "utf8").split("\n").length }));
  const problems = testSizeProblems(files, testLinesPerCodeLine);
  if (problems.length > 0) {
    console.error(problems.join("\n\n"));
    process.exitCode = 1;
  }
}
