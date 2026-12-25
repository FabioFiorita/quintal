import type { ArrowFunctionExpression, Function } from "oxc-parser";
import { products } from "../release/products.ts";
import { walk, withoutTypeWrappers, type Node, type ParsedFile } from "./syntax.ts";

const smallestFunction = 20;
const smallestBlock = 40;

/** A piece of code written the same way whatever its formatting, types and local names are. */
export interface Shape {
  text: string;
  start: number;
  end: number;
}

type Token = string | { local: string };

const leftOut = new Set([
  "type",
  "start",
  "end",
  "range",
  "loc",
  "parent",
  "raw",
  "optional",
  "accessibility",
  "declare",
  "definite",
  "decorators",
  "directive",
  "typeAnnotation",
  "returnType",
  "typeParameters",
  "typeArguments",
  "closingElement",
  "closingFragment",
  "openingFragment",
]);

const productNames = new RegExp(products.join("|"), "gi");
export const withoutProduct = (text: string) => text.replace(productNames, "product");

export const isFunction = (node: Node): node is Function | ArrowFunctionExpression =>
  node.type === "FunctionDeclaration" ||
  node.type === "FunctionExpression" ||
  node.type === "ArrowFunctionExpression";

function namesIn(pattern: Node | null): string[] {
  switch (pattern?.type) {
    case "Identifier":
      return [pattern.name];
    case "ObjectPattern":
      return pattern.properties.flatMap((property) =>
        namesIn(property.type === "RestElement" ? property.argument : property.value),
      );
    case "ArrayPattern":
      return pattern.elements.flatMap(namesIn);
    case "AssignmentPattern":
      return namesIn(pattern.left);
    case "RestElement":
      return namesIn(pattern.argument);
    default:
      return [];
  }
}

function localNames({ program }: ParsedFile) {
  const names = new Set<string>();
  const add = (pattern: Node | null) => namesIn(pattern).forEach((name) => names.add(name));
  const topLevel = new Set<Node>(
    program.body.map((statement) =>
      statement.type === "ExportNamedDeclaration" && statement.declaration
        ? statement.declaration
        : statement,
    ),
  );
  walk(program, (node) => {
    if (node.type === "VariableDeclaration" && !topLevel.has(node))
      for (const { id } of node.declarations) add(id);
    if (node.type === "FunctionDeclaration" && !topLevel.has(node)) add(node.id);
    if (isFunction(node)) for (const param of node.params) add(param);
    if (node.type === "CatchClause") add(node.param);
  });
  return names;
}

export function shapesOf(file: ParsedFile): Shape[] {
  const locals = localNames(file);
  const tokens: Token[] = [];
  const pieces: { from: number; to: number; start: number; end: number }[] = [];
  let nodes = 0;

  function writeStatements(statements: readonly Node[]) {
    const marks = statements.map((statement) => {
      const from = tokens.length;
      const before = nodes;
      write(statement);
      const { start, end } = statement;
      return { from, before, to: tokens.length, after: nodes, start, end };
    });
    for (const [index, first] of marks.entries())
      for (const last of marks.slice(index + 1))
        if (last.after - first.before >= smallestBlock)
          pieces.push({ from: first.from, to: last.to, start: first.start, end: last.end });
  }

  function writeValue(value: unknown) {
    if (value === null || value === undefined) tokens.push("_");
    else if (Array.isArray(value)) {
      tokens.push("[");
      for (const item of value) writeValue(item);
      tokens.push("]");
    } else if (typeof value !== "object") tokens.push(withoutProduct(JSON.stringify(value)));
    else if ("type" in value) write(value as Node);
    else for (const field of Object.values(value)) writeValue(field);
  }

  function writeName(node: Node, computed: boolean) {
    if (!computed && (node.type === "Identifier" || node.type === "JSXIdentifier")) {
      nodes += 1;
      tokens.push(withoutProduct(node.name));
    } else write(node);
  }

  function writeFields(node: Node) {
    switch (node.type) {
      case "Identifier":
      case "JSXIdentifier":
        tokens.push(locals.has(node.name) ? { local: node.name } : withoutProduct(node.name));
        break;
      case "Literal":
        tokens.push(
          withoutProduct(typeof node.value === "string" ? JSON.stringify(node.value) : node.raw!),
        );
        break;
      case "JSXText":
        tokens.push(withoutProduct(node.value.replace(/\s+/g, " ").trim()));
        break;
      case "MemberExpression":
        write(node.object);
        tokens.push(".");
        writeName(node.property, node.computed);
        break;
      case "Property":
        writeName(node.key, node.computed);
        tokens.push(":");
        write(node.value);
        break;
      case "JSXAttribute":
        writeName(node.name, false);
        tokens.push("=");
        writeValue(node.value);
        break;
      case "FunctionDeclaration":
      case "FunctionExpression":
      case "ArrowFunctionExpression": {
        tokens.push(node.async ? "async (" : "(");
        for (const param of node.params) write(param);
        tokens.push(")");
        const only = node.body?.type === "BlockStatement" ? node.body.body : [];
        writeValue(
          only.length === 1 && only[0]?.type === "ReturnStatement" ? only[0].argument : node.body,
        );
        break;
      }
      case "Program":
        for (const statement of node.body) write(statement);
        break;
      case "BlockStatement":
        tokens.push("{");
        writeStatements(node.body);
        tokens.push("}");
        break;
      default:
        tokens.push(`${node.type}{`);
        for (const [key, value] of Object.entries(node)) if (!leftOut.has(key)) writeValue(value);
        tokens.push("}");
    }
  }

  function write(wrapped: Node, named = false) {
    const node = withoutTypeWrappers(wrapped);
    if (node.type.startsWith("TS") || node.type === "ImportDeclaration") return;
    if (node.type === "JSXText" && node.value.trim() === "") return;
    const from = tokens.length;
    const before = nodes;
    nodes += 1;
    if (node.type === "VariableDeclarator") {
      write(node.id);
      tokens.push("=");
      if (node.init) write(node.init, node.id.type === "Identifier");
    } else writeFields(node);
    const isNamed = isFunction(node) && (named || node.type === "FunctionDeclaration");
    const isCode = node.type !== "Program" && !node.type.startsWith("Export");
    if (isCode && nodes - before >= (isNamed ? smallestFunction : smallestBlock))
      pieces.push({ from, to: tokens.length, start: node.start, end: node.end });
  }

  write(file.program);
  return pieces.map(({ from, to, start, end }) => {
    const numbers = new Map<string, number>();
    const text = tokens.slice(from, to).map((token) => {
      if (typeof token === "string") return token;
      const number = numbers.get(token.local) ?? numbers.size;
      numbers.set(token.local, number);
      return `$${number}`;
    });
    return { text: text.join(" "), start, end };
  });
}
