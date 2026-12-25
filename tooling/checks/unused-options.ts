import type { ArrowFunctionExpression, Function } from "oxc-parser";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isFunction } from "./code-shape.ts";
import { lineAt, parsed, walk, withoutTypeWrappers, type Node, type ParsedFile } from "./syntax.ts";

export const messages = {
  unused: (name: string, option: string) =>
    `Nothing gives \`${name}\` its \`${option}\`. Remove it with the code only it reaches, and add it the day a caller needs it.`,
};

/** The names an object fills, or nothing when they can't be read from the call. */
type Filled = ReadonlySet<string> | undefined;

interface Calls {
  filled: Filled[][];
  /** Handed over or spread, so someone else decides what it gets. */
  outOfSight: boolean;
}

const isTest = (path: string) => /\.spec\.|testing|\/fake-/.test(path);
const isCode = (path: string) =>
  /\.(?:tsx?|[cm]js|astro)$/.test(path) && !/\.gen\.|\.d\.ts$|\/shadcn\/|\/locales\//.test(path);

function nameOf(node: Node): string | undefined {
  switch (node.type) {
    case "Identifier":
    case "JSXIdentifier":
      return node.name;
    case "MemberExpression":
      return node.computed ? undefined : nameOf(node.property);
    case "JSXMemberExpression":
      return node.property.name;
    default:
      return undefined;
  }
}

function keysOf(wrapped: Node): Filled {
  const node = withoutTypeWrappers(wrapped);
  if (node.type !== "ObjectExpression") return undefined;
  const keys = node.properties.map((property) =>
    property.type === "SpreadElement" || property.computed ? undefined : nameOf(property.key),
  );
  return keys.includes(undefined) ? undefined : new Set(keys as string[]);
}

function attributesOf(node: Node): Filled {
  if (node.type !== "JSXElement") return undefined;
  const names = node.openingElement.attributes.map((attribute) =>
    attribute.type === "JSXAttribute" ? nameOf(attribute.name) : undefined,
  );
  if (names.includes(undefined)) return undefined;
  return new Set([...(names as string[]), ...(node.children.length > 0 ? ["children"] : [])]);
}

function callsIn(files: readonly ParsedFile[]) {
  const calls = new Map<string, Calls>();
  const of = (name: string) => {
    const known = calls.get(name) ?? { filled: [], outOfSight: false };
    calls.set(name, known);
    return known;
  };
  const called = (callee: Node, filled: Filled[] | undefined) => {
    const name = nameOf(callee);
    if (name === undefined) return;
    if (filled) of(name).filled.push(filled);
    else of(name).outOfSight = true;
  };
  for (const { program } of files) {
    const onlyNames = new Set<Node | null>();
    walk(program, (node) => {
      switch (node.type) {
        case "CallExpression":
        case "NewExpression": {
          const callee = withoutTypeWrappers(node.callee);
          onlyNames.add(callee.type === "MemberExpression" ? callee.property : callee);
          const spread = node.arguments.some(({ type }) => type === "SpreadElement");
          called(callee, spread ? undefined : node.arguments.map(keysOf));
          break;
        }
        case "JSXElement":
          called(node.openingElement.name, [attributesOf(node)]);
          break;
        case "ImportSpecifier":
        case "ExportSpecifier": {
          const [from, to] =
            node.type === "ImportSpecifier"
              ? [node.imported, node.local]
              : [node.local, node.exported];
          onlyNames.add(from).add(to);
          if (nameOf(from) !== nameOf(to)) called(from, undefined);
          break;
        }
        case "FunctionDeclaration":
        case "VariableDeclarator":
          onlyNames.add(node.id);
          break;
        case "Property":
          if (!node.shorthand) onlyNames.add(node.key);
          break;
        case "TSTypeQuery":
          onlyNames.add(node.exprName);
          break;
        case "Identifier":
          if (!onlyNames.has(node)) of(node.name).outOfSight = true;
          break;
        default:
      }
    });
  }
  return calls;
}

function functionsIn({ program }: ParsedFile) {
  const functions: { name: string; code: Function | ArrowFunctionExpression }[] = [];
  const add = (name: Node | null, value: Node | null) => {
    const code = value && withoutTypeWrappers(value);
    const called = name && nameOf(name);
    if (called && code && isFunction(code)) functions.push({ name: called, code });
  };
  walk(program, (node) => {
    if (node.type === "FunctionDeclaration") add(node.id, node);
    if (node.type === "VariableDeclarator") add(node.id, node.init);
    if (node.type === "Property" && !node.computed) add(node.key, node.value);
  });
  return functions;
}

function optionsIn({ program }: ParsedFile) {
  const shapes = new Map<string, readonly Node[]>();
  walk(program, (node) => {
    if (node.type === "TSInterfaceDeclaration") shapes.set(node.id.name, node.body.body);
    if (node.type === "TSTypeAliasDeclaration" && node.typeAnnotation.type === "TSTypeLiteral")
      shapes.set(node.id.name, node.typeAnnotation.members);
  });
  return (type: Node | undefined) => {
    const members =
      type?.type === "TSTypeLiteral"
        ? type.members
        : type?.type === "TSTypeReference"
          ? (shapes.get(nameOf(type.typeName) ?? "") ?? [])
          : [];
    return members.flatMap((member) =>
      member.type === "TSPropertySignature" && member.optional ? (nameOf(member.key) ?? []) : [],
    );
  };
}

function unusedIn(file: ParsedFile, calls: ReadonlyMap<string, Calls>) {
  const optionsOf = optionsIn(file);
  return functionsIn(file).flatMap(({ name, code }) => {
    const { filled = [], outOfSight = true } = calls.get(name) ?? {};
    if (outOfSight || filled.length === 0) return [];
    return code.params.flatMap((param, index) => {
      const target = param.type === "AssignmentPattern" ? param.left : param;
      if (target.type !== "Identifier" && target.type !== "ObjectPattern") return [];
      const line = lineAt(file, param.start);
      const at = (option: string) => `${file.path}:${line}: ${messages.unused(name, option)}`;
      const optional = target !== param || Boolean(target.optional);
      if (optional && filled.every(({ length }) => length <= index))
        return [at(target.type === "Identifier" ? target.name : "options")];
      const given = filled.flatMap((call) => (call.length > index ? [call[index]] : []));
      if (given.includes(undefined)) return [];
      return optionsOf(target.typeAnnotation?.typeAnnotation)
        .filter((option) => !given.some((keys) => keys?.has(option)))
        .map(at);
    });
  });
}

export function unusedOptionProblems(sources: ReadonlyMap<string, string>): string[] {
  const files = [...sources]
    .filter(([path]) => !path.endsWith(".astro"))
    .map(([path, source]) => parsed(path, source));
  const calls = callsIn(files);
  const pages = [...sources].flatMap(([path, source]) => (path.endsWith(".astro") ? source : []));
  for (const [name, known] of calls)
    known.outOfSight ||= pages.some((page) => new RegExp(`\\b${name}\\b`).test(page));
  return files.filter(({ path }) => !isTest(path)).flatMap((file) => unusedIn(file, calls));
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "apps", "packages", "tooling"],
    { cwd: root, encoding: "utf8" },
  );
  const sources = paths
    .split("\n")
    .filter((path) => isCode(path) && existsSync(join(root, path)))
    .map((path) => [path, readFileSync(join(root, path), "utf8")] as const);
  const problems = unusedOptionProblems(new Map(sources));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
