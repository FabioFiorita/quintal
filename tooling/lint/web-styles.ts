import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative } from "node:path/posix";
import { browserParts, webUiParts } from "./app-parts.ts";
import { classProblems, hasMarkupArrow, uiMessages } from "./ui-patterns.ts";

export interface Problem {
  readonly path: string;
  readonly line: number;
  readonly message: string;
}

export interface Statement {
  readonly kind: "statement";
  readonly text: string;
  readonly line: number;
}

export interface Block {
  readonly kind: "block";
  readonly prelude: string;
  readonly line: number;
  readonly children: Node[];
}

export type Node = Statement | Block;

export const webStyleMessage =
  "Style web UI with Tailwind classes and theme tokens in the markup. The only stylesheet is the app's Tailwind entry, as shadcn writes it: imports, the layer order, @theme tokens, light and dark token values, @font-face, and base rules that only @apply classes. A product's theme lives in its web app's src/theme.css, and the product's other web parts import it as @<product>/web/theme.css instead of Tailwind.";

const webStylePath = new RegExp(
  `^apps/[^/]+/(?:(?:${webUiParts.join("|")})/src/.*\\.css|(?:${browserParts.join("|")})/src/.*\\.astro)$`,
);

export function isWebStylePath(path: string): boolean {
  return webStylePath.test(path);
}

export function parseStylesheet(source: string): Node[] {
  const root: Node[] = [];
  const stack: { children: Node[] }[] = [{ children: root }];
  let buffer = "";
  let line = 1;
  let start = 1;
  const top = () => stack[stack.length - 1]?.children ?? root;
  const flush = () => {
    const text = buffer.trim();
    if (text !== "") top().push({ kind: "statement", text, line: start });
    buffer = "";
  };
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index] ?? "";
    if (character === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      const comment = source.slice(index, end === -1 ? source.length : end + 2);
      line += comment.split("\n").length - 1;
      index += comment.length - 1;
      continue;
    }
    if (buffer.trim() === "") start = line;
    if (character === '"' || character === "'") {
      let end = index + 1;
      while (end < source.length && source[end] !== character) end += source[end] === "\\" ? 2 : 1;
      buffer += source.slice(index, end + 1);
      index = end;
      continue;
    }
    if (character === "\n") line += 1;
    if (character === "{") {
      const block: Block = { kind: "block", prelude: buffer.trim(), line: start, children: [] };
      top().push(block);
      stack.push(block);
      buffer = "";
    } else if (character === "}") {
      flush();
      if (stack.length > 1) stack.pop();
    } else if (character === ";") {
      flush();
    } else {
      buffer += character;
    }
  }
  flush();
  return root;
}

const tokenSelector = /^(?::root|html|\.dark|\.light|\[data-theme(?:=[^\]]+)?\])(?:\S*)$/;
const colorSchemeMedia = /^@media\s*\(\s*prefers-color-scheme\s*:\s*(?:light|dark)\s*\)$/;

function isTokenDeclaration(node: Node) {
  return node.kind === "statement" && /^(?:--[\w-]+|color-scheme)\s*:/.test(node.text);
}

function isTokenBlock(node: Block) {
  const selectors = node.prelude.split(",").map((selector) => selector.trim());
  return (
    selectors.every((selector) => tokenSelector.test(selector)) &&
    node.children.every(isTokenDeclaration)
  );
}

function isApplyRule(node: Node): boolean {
  if (node.kind === "statement") return false;
  if (node.prelude.startsWith("@media")) return node.children.every(isApplyRule);
  if (node.prelude.startsWith("@")) return false;
  return node.children.every(
    (child) => child.kind === "statement" && child.text.startsWith("@apply "),
  );
}

function allowedEntryNode(node: Node): boolean {
  if (node.kind === "statement")
    return /^@(?:import|source|custom-variant|layer)\s/.test(node.text);
  if (/^@theme(?:\s+(?:inline|static|reference|default))*$/.test(node.prelude)) return true;
  if (node.prelude === "@font-face") return true;
  if (node.prelude === "@layer base") return node.children.every(isApplyRule);
  if (colorSchemeMedia.test(node.prelude))
    return node.children.every((child) => child.kind === "block" && isTokenBlock(child));
  return isTokenBlock(node);
}

function importsTailwind(path: string, nodes: Node[]) {
  const product = path.split("/")[1] ?? "";
  const entryImport = new RegExp(`^@import\\s+["'](?:tailwindcss|@${product}/web/theme\\.css)["']`);
  return nodes.some((node) => node.kind === "statement" && entryImport.test(node.text));
}

function reducedMotionProblems(path: string, source: string): Problem[] {
  const animation = /--animate-[\w-]+\s*:|@keyframes\s/.exec(source);
  if (!animation) return [];
  if (/motion-reduce:animate-none|prefers-reduced-motion:\s*reduce/.test(source)) return [];
  const line = source.slice(0, animation.index).split("\n").length;
  return [{ path, line, message: uiMessages.reducedMotion }];
}

export const sharedWebScreens = "packages/*/src/web/**/*.tsx";

export function sharedSourceMessage(source: string) {
  return `Add @source "${source}"; to this web app's Tailwind entry. Tailwind scans only the app's own files, so without it the shared web screens in packages/*/src/web, like @quintal/auth/web, lose the classes they use. A bare folder glob such as packages/*/src/web matches nothing.`;
}

function sharedSourceProblems(path: string, nodes: Node[]): Problem[] {
  if (!/^apps\/[^/]+\/web\/src\//.test(path)) return [];
  const tailwind = nodes.some(
    (node) => node.kind === "statement" && /^@import\s+["']tailwindcss["']/.test(node.text),
  );
  if (!tailwind) return [];
  const source = relative(dirname(path), sharedWebScreens);
  const covered = nodes.some(
    (node) =>
      node.kind === "statement" &&
      (node.text === `@source "${source}"` || node.text === `@source '${source}'`),
  );
  return covered ? [] : [{ path, line: 1, message: sharedSourceMessage(source) }];
}

export function stylesheetProblems(path: string, source: string): Problem[] {
  const nodes = parseStylesheet(source);
  if (!importsTailwind(path, nodes)) return [{ path, line: 1, message: webStyleMessage }];
  return [
    ...sharedSourceProblems(path, nodes),
    ...nodes
      .filter((node) => !allowedEntryNode(node))
      .map((node) => ({ path, line: node.line, message: webStyleMessage })),
    ...reducedMotionProblems(path, source),
  ];
}

const rawColorClass = /-\[(?:#|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\()/;
const paletteColor = new RegExp(
  `(?:^|[\\s"'\`:])!?-?(?:bg|text|border(?:-[xytrblse])?|outline|ring(?:-offset)?|fill|stroke|accent|caret|decoration|divide|placeholder|shadow|inset-shadow|drop-shadow|from|via|to)-(?:(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe)-(?:50|[1-9]00|950)|black|white)(?:\\/[\\w.%]+)?(?=$|[\\s"'\`!])`,
);
const colorAttribute =
  /\s(?:fill|stroke|color|stop-color|flood-color|lighting-color)=["'](?:#|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\()/;

export function templateProblems(path: string, source: string): Problem[] {
  const template = source.replace(/^---\n[\s\S]*?\n---\n/, (frontmatter) =>
    "\n".repeat(frontmatter.split("\n").length - 1),
  );
  return template.split("\n").flatMap((text, index) => {
    const line = index + 1;
    const style =
      /<style[\s>]/.test(text) ||
      /\sstyle=/.test(text) ||
      rawColorClass.test(text) ||
      paletteColor.test(text) ||
      colorAttribute.test(text);
    return [
      ...(style ? [{ path, line, message: webStyleMessage }] : []),
      ...classProblems(text).map((problem) => ({ path, line, message: uiMessages[problem] })),
      ...(hasMarkupArrow(text) ? [{ path, line, message: uiMessages.labelArrows }] : []),
    ];
  });
}

export function webStyleProblems(files: readonly { path: string; source: string }[]): Problem[] {
  const problems: Problem[] = [];
  const entries = new Map<string, string>();
  for (const { path, source } of files) {
    if (path.endsWith(".astro")) {
      problems.push(...templateProblems(path, source));
      continue;
    }
    const app = path.split("/").slice(0, 3).join("/");
    const found = stylesheetProblems(path, source);
    const entry = entries.get(app);
    if (found.length === 0 && entry !== undefined && entry !== path) {
      problems.push({
        path,
        line: 1,
        message: `${webStyleMessage} ${entry} is already this app's entry.`,
      });
      continue;
    }
    if (found.length === 0) entries.set(app, path);
    problems.push(...found);
  }
  return problems;
}

if (import.meta.main) {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => isWebStylePath(path) && existsSync(path))
    .sort();
  const problems = webStyleProblems(
    paths.map((path) => ({ path, source: readFileSync(path, "utf8") })),
  );
  for (const problem of problems)
    console.error(`${problem.path}:${problem.line}: ${problem.message}`);
  if (problems.length > 0) process.exitCode = 1;
}
