import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSync } from "oxc-parser";

export const noCommentsMessage =
  "Code here has no comments, in any language: agents copy them, and they go stale. Delete each one. What it said goes in a name, a type, a test or a workflow step's name, and the story of the change goes in the pull request.";

export interface Comment {
  start: number;
  end: number;
}

type Reader = (path: string, source: string) => Comment[];

const typeReference = /^\/\s*<reference\s+(?:types|lib|path)=["'][^"']+["']\s*\/\s*>\s*$/;

const script: Reader = (path, source) => {
  const { comments, errors } = parseSync(path, source);
  if (errors[0]) throw new Error(`${path} can't be read: ${errors[0].message}`);
  return comments.filter(({ type, value }) => type === "Block" || !typeReference.test(value));
};

const textThenComment =
  (pattern: RegExp): Reader =>
  (_path, source) =>
    [...source.matchAll(pattern)].flatMap(({ index, 0: found, groups }) =>
      groups?.["comment"] === undefined ? [] : [{ start: index, end: index + found.length }],
    );

const json = textThenComment(/"(?:\\.|[^"\\\n])*"|(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)/g);
const css = textThenComment(
  /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|url\([^)]*\)|(?<comment>\/\*[\s\S]*?\*\/)/g,
);
const swift = textThenComment(
  /^\/\/ swift-tools-version:.*$|#+"[\s\S]*?"#+|"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)/gm,
);
const markup = textThenComment(/(?<comment><!--[\s\S]*?-->)/g);
const sql = textThenComment(
  /--> statement-breakpoint|'(?:''|[^'])*'|"[^"]*"|`[^`]*`|(?<comment>--.*|\/\*[\s\S]*?\*\/)/g,
);
const hash = textThenComment(
  /\buses: \S+@[0-9a-f]{40} # v[\d.]+$|(?<![^\s[{(,:=])(?:"(?:\\.|[^"\\\n])*"|'[^'\n]*')|(?<!\S)(?<comment>#(?!!).*)/gm,
);

const astroScript =
  /^---\n(?<frontmatter>[\s\S]*?)\n---$|<script(?:[^>]*[^/>])?>(?<client>[\s\S]*?)<\/script>/gm;
const astroMarkup = textThenComment(/(?<comment><!--[\s\S]*?-->|\{?\/\*[\s\S]*?\*\/\}?)/g);

const astro: Reader = (path, source) => {
  const scripts = [...source.matchAll(astroScript)].flatMap(({ index, 0: whole, groups }) => {
    const code = groups?.["frontmatter"] ?? groups?.["client"] ?? "";
    const offset = index + whole.indexOf(code);
    return script(`${path}.ts`, code).map(({ start, end }) => ({
      start: start + offset,
      end: end + offset,
    }));
  });
  const rest = source.replace(astroScript, (whole) => " ".repeat(whole.length));
  return [...scripts, ...astroMarkup(path, rest)];
};

const readers: Readonly<Record<string, Reader>> = {
  ...Object.fromEntries(
    [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].map((type) => [type, script]),
  ),
  ...Object.fromEntries([".json", ".jsonc", ".xcstrings"].map((type) => [type, json])),
  ...Object.fromEntries([".html", ".svg", ".plist"].map((type) => [type, markup])),
  ...Object.fromEntries(
    [".yml", ".yaml", ".rb", ".podspec", ".sh", ".toml", ".gitignore", ".editorconfig"].map(
      (type) => [type, hash],
    ),
  ),
  ".astro": astro,
  ".css": css,
  ".sql": sql,
  ".swift": swift,
};

const holdsNoCode = new Set(
  ".md .txt .png .jpg .webp .ttf .mp3 .webm .patch .provisionprofile .gitkeep .node-version LICENSE _headers".split(
    " ",
  ),
);

const writtenByATool =
  /(?:^|\/)(?:routeTree\.gen\.ts|pnpm-lock\.yaml)$|^packages\/ui\/src\/ui\/shadcn\//;

export function commentsIn(path: string, source: string): Comment[] {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const type = extname(name) || name;
  if (writtenByATool.test(path) || holdsNoCode.has(type)) return [];
  const read = readers[type];
  if (!read)
    throw new Error(
      `${path} is a kind of file this check can't read yet. Add ${type} to readers in tooling/checks/no-comments.ts, or to holdsNoCode.`,
    );
  return read(path, source);
}

export function commentProblems(path: string, source: string) {
  return commentsIn(path, source).map(({ start, end }) => {
    const line = source.slice(0, start).split("\n").length;
    return `${path}:${line} ${source.slice(start, end).split("\n")[0]}`;
  });
}

export function sourceFiles(root: string) {
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter((path) => path && lstatSync(join(root, path), { throwIfNoEntry: false })?.isFile());
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const problems = sourceFiles(root).flatMap((path) =>
    commentProblems(path, readFileSync(join(root, path), "utf8")),
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(noCommentsMessage);
    process.exitCode = 1;
  }
}
