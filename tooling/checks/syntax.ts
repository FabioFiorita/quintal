import { parseSync, visitorKeys, type Node, type Program } from "oxc-parser";

export type { Node };

export interface ParsedFile {
  path: string;
  source: string;
  program: Program;
}

export function parsed(path: string, source: string): ParsedFile {
  const { program, errors } = parseSync(path, source);
  if (errors[0]) throw new Error(`${path} can't be read: ${errors[0].message}`);
  return { path, source, program };
}

export function lineOf({ source }: ParsedFile, { start }: { start: number }) {
  return source.slice(0, start).split("\n").length;
}

function childrenOf(node: Node): Node[] {
  const fields = node as unknown as Record<string, Node | (Node | null)[] | null | undefined>;
  return (visitorKeys[node.type] ?? [])
    .flatMap((key) => fields[key] ?? [])
    .filter((child) => child !== null);
}

export function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  for (const child of childrenOf(node)) walk(child, visit);
}

export function withoutTypeWrappers(node: Node): Node {
  return node.type === "TSAsExpression" ||
    node.type === "TSSatisfiesExpression" ||
    node.type === "TSNonNullExpression" ||
    node.type === "ParenthesizedExpression" ||
    node.type === "ChainExpression"
    ? withoutTypeWrappers(node.expression)
    : node;
}
