import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path/posix";
import { browserParts, webUiParts } from "./app-parts.ts";
import {
  classProblems,
  hasMarkupArrow,
  hasMiddleDot,
  uiMessages,
  withoutTitles,
} from "./ui-patterns.ts";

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
  "Style web UI with Tailwind classes and theme tokens in the markup. The only stylesheet is the app's Tailwind entry, as shadcn writes it: imports, the layer order, @theme tokens, light and dark token values, @font-face, and base rules that only @apply classes. It starts with the import of @quintal/ui/web/base.css, which brings Tailwind, the names of the colours and the classes of every shared web part. A product's theme lives in its web app's src/theme.css, and the product's other web parts import it as @<product>/web/theme.css instead.";

const webStylePath = new RegExp(
  `^(?:apps/[^/]+/(?:(?:${webUiParts.join("|")})/src/.*\\.css|(?:${browserParts.join("|")})/src/.*\\.astro)|packages/[^/]+/src/web/.*\\.(?:astro|css))$`,
);

function isWebStylePath(path: string): boolean {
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

const baseStyles = "packages/ui/src/web/base.css";

function importsBase(path: string, nodes: Node[]) {
  if (path === baseStyles) return true;
  const product = path.split("/")[1] ?? "";
  const entryImport = new RegExp(
    `^@import\\s+["'](?:@quintal/ui/web/base\\.css|@${product}/web/theme\\.css)["']`,
  );
  return nodes.some((node) => node.kind === "statement" && entryImport.test(node.text));
}

function reducedMotionProblems(path: string, source: string): Problem[] {
  const animation = /--animate-[\w-]+\s*:|@keyframes\s/.exec(source);
  if (!animation) return [];
  if (/motion-reduce:animate-none|prefers-reduced-motion:\s*reduce/.test(source)) return [];
  const line = source.slice(0, animation.index).split("\n").length;
  return [{ path, line, message: uiMessages.reducedMotion }];
}

export function keyframesCollisionMessage(name: string, specifier: string) {
  return `@keyframes ${name} replaces the @keyframes ${name} that "${specifier}" defines, because the stylesheet's own definition comes later, so every class from "${specifier}" that plays it plays this animation instead. tw-animate-css's animate-in, for example, plays enter on dialog backdrops, menus and tooltips. Give this animation a name of its own, such as rise, and rename its --animate-* token and the classes that use it.`;
}

function keyframesBlocks(nodes: readonly Node[]): { name: string; line: number }[] {
  return nodes.flatMap((node) => {
    if (node.kind === "statement") return [];
    const name = /^@keyframes\s+(\S+)$/.exec(node.prelude)?.[1];
    return name === undefined
      ? keyframesBlocks(node.children)
      : [{ name, line: node.line }, ...keyframesBlocks(node.children)];
  });
}

function importSpecifiers(nodes: readonly Node[]): string[] {
  return nodes.flatMap((node) => {
    if (node.kind !== "statement") return [];
    const specifier = /^@import\s+["']([^"']+)["']/.exec(node.text)?.[1];
    return specifier === undefined ? [] : [specifier];
  });
}

function styleExport(entry: unknown): string | undefined {
  if (typeof entry === "string") return entry.endsWith(".css") ? entry : undefined;
  if (typeof entry !== "object" || entry === null) return undefined;
  const conditions = entry as Record<string, unknown>;
  return styleExport(conditions["style"]) ?? styleExport(conditions["default"]);
}

export function resolveStylesheet(from: string, specifier: string): string | undefined {
  if (specifier.startsWith(".")) {
    const path = join(dirname(from), specifier);
    return existsSync(path) ? realpathSync(path) : undefined;
  }
  const parts = specifier.split("/");
  const name = specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? "");
  const subpath = `.${specifier.slice(name.length)}`;
  for (let directory = dirname(from); ; directory = dirname(directory)) {
    const root = join(directory, "node_modules", name);
    const manifestPath = join(root, "package.json");
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
        exports?: Record<string, unknown>;
        style?: string;
      };
      const target =
        styleExport(manifest.exports?.[subpath]) ??
        (subpath === "." ? manifest.style : subpath.endsWith(".css") ? subpath : undefined);
      const path = target === undefined ? undefined : join(root, target);
      return path !== undefined && existsSync(path) ? realpathSync(path) : undefined;
    }
    if (directory === "/" || directory === "." || directory === "") return undefined;
  }
}

export function importedKeyframes(path: string, source: string): Map<string, string> {
  const names = new Map<string, string>();
  const visited = new Set<string>();
  const visit = (from: string, nodes: readonly Node[], specifier: string | undefined) => {
    for (const next of importSpecifiers(nodes)) {
      const file = resolveStylesheet(from, next);
      if (file === undefined || visited.has(file)) continue;
      visited.add(file);
      const imported = parseStylesheet(readFileSync(file, "utf8"));
      for (const { name } of keyframesBlocks(imported))
        if (!names.has(name)) names.set(name, specifier ?? next);
      visit(file, imported, specifier ?? next);
    }
  };
  visit(path, parseStylesheet(source), undefined);
  return names;
}

function keyframesCollisionProblems(
  path: string,
  nodes: readonly Node[],
  imported: ReadonlyMap<string, string>,
): Problem[] {
  return keyframesBlocks(nodes).flatMap(({ name, line }) => {
    const specifier = imported.get(name);
    return specifier === undefined
      ? []
      : [{ path, line, message: keyframesCollisionMessage(name, specifier) }];
  });
}

export function stylesheetProblems(
  path: string,
  source: string,
  imported: ReadonlyMap<string, string> = new Map(),
): Problem[] {
  const nodes = parseStylesheet(source);
  if (!importsBase(path, nodes)) return [{ path, line: 1, message: webStyleMessage }];
  return [
    ...nodes
      .filter((node) => !allowedEntryNode(node))
      .map((node) => ({ path, line: node.line, message: webStyleMessage })),
    ...reducedMotionProblems(path, source),
    ...keyframesCollisionProblems(path, nodes, imported),
  ];
}

const rawColorClass = /-\[(?:#|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\()/;
const paletteColor = new RegExp(
  `(?:^|[\\s"'\`:])!?-?(?:bg|text|border(?:-[xytrblse])?|outline|ring(?:-offset)?|fill|stroke|accent|caret|decoration|divide|placeholder|shadow|inset-shadow|drop-shadow|from|via|to)-(?:(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe)-(?:50|[1-9]00|950)|black|white)(?:\\/[\\w.%]+)?(?=$|[\\s"'\`!])`,
);
const colorAttribute =
  /\s(?:fill|stroke|color|stop-color|flood-color|lighting-color)=["'](?:#|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\()/;

const layoutTitle = /(<Layout\b[^>]*?\stitle=)(?:\{`[^`]*`\}|\{[^}]*\}|"[^"]*")/g;

export function templateProblems(path: string, source: string): Problem[] {
  const template = source
    .replace(/^---\n[\s\S]*?\n---\n/, (frontmatter) =>
      "\n".repeat(frontmatter.split("\n").length - 1),
    )
    .replace(layoutTitle, "$1");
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
      ...(hasMiddleDot(withoutTitles(text))
        ? [{ path, line, message: uiMessages.middleDots }]
        : []),
    ];
  });
}

export function webStyleProblems(
  files: readonly { path: string; source: string; imported?: ReadonlyMap<string, string> }[],
): Problem[] {
  const problems: Problem[] = [];
  const entries = new Map<string, string>();
  for (const { path, source, imported } of files) {
    if (path.endsWith(".astro")) {
      problems.push(...templateProblems(path, source));
      continue;
    }
    const app = path.split("/").slice(0, 3).join("/");
    const found = stylesheetProblems(path, source, imported);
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

const webTheme = /^apps\/[^/]+\/web\/src\/theme\.css$/;
const sharedWebPart = /^packages\/[^/]+\/src\/(?:web|ui\/shadcn)\/.*\.tsx$/;
const colorClass =
  /(?<![\w-])(?:bg|text|border(?:-[xytrblse])?|outline|ring(?:-offset)?|fill|stroke|accent|caret|decoration|divide|placeholder|shadow|from|via|to)-([a-z][\w-]*)/g;

export function missingTokenMessage(name: string, part: string) {
  return `This theme has no --color-${name}, which ${part} uses, so Tailwind writes no class for it and the part shows without that colour. Add --color-${name} to @theme inline, with one of this product's own colours.`;
}

export function missingTokenProblems(
  files: readonly { path: string; source: string }[],
): Problem[] {
  const themes = files
    .filter(({ path }) => webTheme.test(path))
    .map(({ path, source }) => ({
      path,
      colors: new Set([...source.matchAll(/--color-([\w-]+)\s*:/g)].map(([, name = ""]) => name)),
    }));
  const known = new Set(themes.flatMap(({ colors }) => [...colors]));
  const used = new Map<string, string>();
  for (const { path, source } of files) {
    if (!sharedWebPart.test(path) || path.endsWith(".spec.tsx")) continue;
    for (const [, name = ""] of source.matchAll(colorClass))
      if (known.has(name) && !used.has(name)) used.set(name, path);
  }
  return themes.flatMap(({ path, colors }) =>
    [...used]
      .filter(([name]) => !colors.has(name))
      .map(([name, part]) => ({ path, line: 1, message: missingTokenMessage(name, part) })),
  );
}

if (import.meta.main) {
  const tracked = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", "packages"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => existsSync(path))
    .sort();
  const paths = tracked.filter(isWebStylePath);
  const problems = webStyleProblems(
    paths.map((path) => {
      const source = readFileSync(path, "utf8");
      return path.endsWith(".css")
        ? { path, source, imported: importedKeyframes(path, source) }
        : { path, source };
    }),
  );
  problems.push(
    ...missingTokenProblems(
      tracked
        .filter((path) => webTheme.test(path) || sharedWebPart.test(path))
        .map((path) => ({ path, source: readFileSync(path, "utf8") })),
    ),
  );
  for (const problem of problems)
    console.error(`${problem.path}:${problem.line}: ${problem.message}`);
  if (problems.length > 0) process.exitCode = 1;
}
