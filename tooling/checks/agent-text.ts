import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const agentTextGlobs = ["AGENTS.md", "apps/*/AGENTS.md", ".agents/skills/**/*.md"];
export const rootAgentsBudget = 9_728;

const repoPathPrefixes = ["apps/", "packages/", "tooling/", ".agents/"];
const removedReference = "hello-reference";
const pnpmCommands = new Set([
  "add",
  "audit",
  "create",
  "dlx",
  "exec",
  "i",
  "install",
  "licenses",
  "list",
  "ls",
  "outdated",
  "patch",
  "patch-commit",
  "rebuild",
  "remove",
  "rm",
  "store",
  "up",
  "update",
  "why",
]);
const pnpmFlagsWithValue = new Set(["--filter", "-F", "--dir", "-C"]);

interface Manifest {
  name?: string;
  scripts?: Record<string, string>;
}

interface Workspace {
  root: Manifest;
  packages: Manifest[];
}

interface CodeSpan {
  file: string;
  line: number;
  text: string;
}

function readManifest(path: string): Manifest {
  return JSON.parse(readFileSync(path, "utf8")) as Manifest;
}

function readWorkspace(root: string): Workspace {
  const workspaceFile = join(root, "pnpm-workspace.yaml");
  const patterns = existsSync(workspaceFile)
    ? (/^packages:\n((?:[ \t]+-.*\n?)+)/m
        .exec(readFileSync(workspaceFile, "utf8"))?.[1]
        ?.split("\n")
        .map((line) => line.replace(/^\s*-\s*/, "").replace(/^["']|["']$/g, ""))
        .filter(Boolean) ?? [])
    : [];
  return {
    root: readManifest(join(root, "package.json")),
    packages: patterns
      .flatMap((pattern) => globSync(`${pattern}/package.json`, { cwd: root }))
      .map((path) => readManifest(join(root, path))),
  };
}

function codeSpans(file: string, markdown: string): CodeSpan[] {
  const spans: CodeSpan[] = [];
  let fenced = false;
  markdown.split("\n").forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return;
    }
    if (fenced) return;
    for (const match of line.matchAll(/`([^`]+)`/g)) {
      spans.push({ file, line: index + 1, text: match[1] ?? "" });
    }
  });
  return spans;
}

function repoPaths(span: string): string[] {
  if (span.includes(removedReference)) return [];
  return span
    .split(/\s+/)
    .map((token) => token.replace(/^["'(]+|["'),.;]+$/g, "").replace(/:\d+$/, ""))
    .filter((token) => repoPathPrefixes.some((prefix) => token.startsWith(prefix)));
}

function pathExists(root: string, path: string): boolean {
  const pattern = path.replace(/<[^>]+>/g, "*");
  if (/[*{]/.test(pattern)) return globSync(pattern, { cwd: root }).length > 0;
  return existsSync(join(root, pattern));
}

function deadPathProblem({ file, line, text }: CodeSpan, path: string): string {
  const shown = path === text ? `\`${path}\`` : `\`${path}\` (in \`${text}\`)`;
  return `${file}:${line} names ${shown}, which doesn't exist. Agents copy what these docs point at, so a dead path teaches a pattern the repo dropped. Point it at the file that carries the pattern now, or delete the line; for the removed reference product, write it as \`git show ${removedReference}:<path>\`.`;
}

function scriptProblem(span: CodeSpan, workspace: Workspace): string | undefined {
  const tokens = span.text.trim().split(/\s+/);
  const pnpm = tokens.indexOf("pnpm");
  if (pnpm === -1) return undefined;
  const args = tokens.slice(pnpm + 1);
  let filter: string | undefined;
  while (args[0]?.startsWith("-")) {
    const flag = args.shift()!;
    if (pnpmFlagsWithValue.has(flag)) {
      const value = args.shift();
      if (flag === "--filter" || flag === "-F") filter = value;
    }
  }
  const explicitRun = args[0] === "run";
  const script = explicitRun ? args[1] : args[0];
  if (script === undefined || script.startsWith("<")) return undefined;
  if (!explicitRun && pnpmCommands.has(script)) {
    if (filter === undefined || workspace.packages.some(({ name }) => name === filter)) {
      return undefined;
    }
  }
  const exactFilter = filter !== undefined && !/[*{./]/.test(filter.replace(/^@[^/]+\//, ""));
  const candidates = exactFilter
    ? workspace.packages.filter(({ name }) => name === filter)
    : filter !== undefined
      ? workspace.packages
      : [workspace.root, ...workspace.packages];
  if (exactFilter && candidates.length === 0) {
    return `${span.file}:${span.line} runs \`${span.text}\`, but no workspace package is named ${filter}. Agents run the commands these docs give them, so a wrong package name fails mid-task. Use the "name" from the package's package.json.`;
  }
  if (candidates.some(({ scripts }) => scripts?.[script] !== undefined)) return undefined;
  const where = exactFilter ? `${filter}'s package.json` : "the root package.json";
  return `${span.file}:${span.line} runs \`${span.text}\`, but ${where} has no "${script}" script. Agents run the commands these docs give them, so a missing script fails mid-task. Use a script that exists, run a tool's binary with \`pnpm exec\`, or add the script.`;
}

export function agentTextProblems(root: string): string[] {
  const workspace = readWorkspace(root);
  const files = agentTextGlobs.flatMap((pattern) => globSync(pattern, { cwd: root })).sort();
  const problems: string[] = [];
  for (const file of files) {
    const markdown = readFileSync(join(root, file), "utf8");
    if (file === "AGENTS.md") {
      const bytes = Buffer.byteLength(markdown);
      if (bytes > rootAgentsBudget) {
        problems.push(
          `AGENTS.md is ${bytes} bytes, over its ${rootAgentsBudget}-byte budget. Every agent reads it on every task, so each line has to carry a judgment no check makes. Delete lines a check now enforces, or move product detail into apps/<product>/AGENTS.md or a skill.`,
        );
      }
    }
    for (const span of codeSpans(file, markdown)) {
      for (const path of repoPaths(span.text)) {
        if (!pathExists(root, path)) problems.push(deadPathProblem(span, path));
      }
      const problem = scriptProblem(span, workspace);
      if (problem) problems.push(problem);
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = agentTextProblems(process.cwd());
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
