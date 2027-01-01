import { existsSync, globSync, lstatSync, readFileSync, readlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import GithubSlugger from "github-slugger";

const claudeLinkGlobs = [
  "AGENTS.md",
  "apps/*/AGENTS.md",
  "packages/*/AGENTS.md",
  "tooling/*/AGENTS.md",
];
export const agentTextGlobs = [
  ...claudeLinkGlobs,
  "apps/*/{ACCESS,checklist}.md",
  ".agents/skills/**/*.md",
];
const linkedGlobs = [...agentTextGlobs, "README.md", "apps/*/*.md"];
export const rootAgentsBudget = 4_608;
export const tableRowBudget = 300;

const repoPathPrefixes = ["apps/", "packages/", "tooling/", ".agents/"];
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

function proseLines(markdown: string): { line: number; text: string }[] {
  let fenced = false;
  return markdown.split("\n").flatMap((text, index) => {
    const fence = /^\s*(```|~~~)/.test(text);
    if (fence) fenced = !fenced;
    return fence || fenced ? [] : [{ line: index + 1, text }];
  });
}

function matchesIn(file: string, markdown: string, pattern: RegExp): CodeSpan[] {
  return proseLines(markdown).flatMap(({ line, text }) =>
    Array.from(text.matchAll(pattern), (match) => ({ file, line, text: match[1] ?? "" })),
  );
}

const codeSpans = (file: string, markdown: string) => matchesIn(file, markdown, /`([^`]+)`/g);

function headingAnchors(markdown: string): Set<string> {
  const slugger = new GithubSlugger();
  return new Set(
    proseLines(markdown).flatMap(({ text }) => {
      const heading = /^#{1,6}\s+(.+?)\s*$/.exec(text)?.[1];
      return heading === undefined ? [] : [slugger.slug(heading.replace(/[`*]/g, ""))];
    }),
  );
}

function deadLinkProblems(root: string, file: string, markdown: string): string[] {
  return matchesIn(file, markdown, /\]\(([^)\s]+)\)/g).flatMap(({ line, text }) => {
    if (/^[a-z][a-z+.-]*:/i.test(text)) return [];
    const [path = "", anchor] = decodeURI(text).split("#");
    const target = join(root, path === "" ? file : join(dirname(file), path));
    if (!existsSync(target))
      return [
        `${file}:${line} links to ${text}, which doesn't exist. Point it at where the file is now, or delete the link.`,
      ];
    if (!anchor || !target.endsWith(".md")) return [];
    return headingAnchors(readFileSync(target, "utf8")).has(anchor)
      ? []
      : [
          `${file}:${line} links to ${text}, and that file has no such heading. Use the heading's own anchor, or delete it from the link.`,
        ];
  });
}

function repoPaths(span: string): string[] {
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
  return `${file}:${line} names ${shown}, which doesn't exist. Correct it, or delete the line.`;
}

const sourceFile = /^[^\s]+\.(?:tsx?|astro|swift|css|sql|jsonc?)$/;

function sourcePointers(file: string, markdown: string): string[] {
  return [
    ...codeSpans(file, markdown),
    ...matchesIn(file, markdown, /\]\((?![a-z]+:)([^)\s#]+)/g),
  ].flatMap(({ line, text }) =>
    sourceFile.test(text)
      ? [
          `${file}:${line} says where ${text} is. An agent finds a file faster than we keep its address right. Name the thing and delete the path. Commands and links to other documents are fine.`,
        ]
      : [],
  );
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

function isLinkTo(path: string, target: string) {
  const linked = lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() ?? false;
  return linked && readlinkSync(path) === target;
}

function claudeLinkProblem(root: string, file: string): string | undefined {
  const link = join(dirname(file), "CLAUDE.md");
  if (isLinkTo(join(root, link), "AGENTS.md")) return undefined;
  return `${file} has no ${link} linking to it, so Claude Code may never read it. Run \`ln -s AGENTS.md ${link}\`.`;
}

function claudeSkillsProblem(root: string): string | undefined {
  if (!existsSync(join(root, ".agents/skills"))) return undefined;
  if (isLinkTo(join(root, ".claude/skills"), "../.agents/skills")) return undefined;
  return "Claude Code reads skills only from .claude/skills, which has to link to .agents/skills. Run `ln -s ../.agents/skills .claude/skills`.";
}

function wideTableProblem(file: string, markdown: string): string | undefined {
  const row = markdown
    .split("\n")
    .findIndex((line) => line.startsWith("|") && line.length > tableRowBudget);
  if (row === -1) return undefined;
  return `${file}:${row + 1} starts a table with rows over ${tableRowBudget} characters. oxfmt pads every row to the widest cell, so one long cell multiplies the bytes agents read. Write the rows as a bulleted list.`;
}

export function agentTextProblems(root: string): string[] {
  const workspace = readWorkspace(root);
  const files = agentTextGlobs.flatMap((pattern) => globSync(pattern, { cwd: root })).sort();
  const problems = claudeLinkGlobs
    .flatMap((pattern) => globSync(pattern, { cwd: root }))
    .sort()
    .flatMap((file) => claudeLinkProblem(root, file) ?? []);
  const skillsProblem = claudeSkillsProblem(root);
  if (skillsProblem) problems.push(skillsProblem);
  const linked = linkedGlobs
    .flatMap((pattern) => globSync(pattern, { cwd: root }))
    .filter((file) => !file.endsWith("CLAUDE.md"));
  for (const file of [...new Set(linked)].sort()) {
    problems.push(...deadLinkProblems(root, file, readFileSync(join(root, file), "utf8")));
  }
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
    const wideTable = wideTableProblem(file, markdown);
    if (wideTable) problems.push(wideTable);
    problems.push(...sourcePointers(file, markdown));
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
