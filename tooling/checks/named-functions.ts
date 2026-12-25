import { isFunction } from "./code-shape.ts";
import { withoutTypeWrappers, type Node, type ParsedFile } from "./syntax.ts";

const fewestWords = 60;
const alike = 0.8;

interface NamedNode {
  name: string;
  node: Node;
}

export interface LongFunction {
  name: string;
  start: number;
  end: number;
  words: string[];
}

function declared(statement: Node | null): NamedNode[] {
  if (statement?.type === "ExportNamedDeclaration") return declared(statement.declaration);
  if (statement?.type === "FunctionDeclaration")
    return statement.id ? [{ name: statement.id.name, node: statement }] : [];
  if (statement?.type !== "VariableDeclaration") return [];
  return statement.declarations.flatMap((node) =>
    node.id.type === "Identifier" && node.init && isFunction(withoutTypeWrappers(node.init))
      ? [{ name: node.id.name, node }]
      : [],
  );
}

export const topLevelFunctions = ({ program }: ParsedFile) => program.body.flatMap(declared);

const wordsOf = (text: string) =>
  text
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
    .replace(/tastik|capshug/gi, "product")
    .match(/[\w$]+|"[^"\n]*"|[^\s\w]/g) ?? [];

export function longFunctions(file: ParsedFile): LongFunction[] {
  return topLevelFunctions(file)
    .map(({ name, node: { start, end } }) => {
      return { name, start, end, words: wordsOf(file.source.slice(start, end)) };
    })
    .filter(({ words }) => words.length >= fewestWords);
}

function sharedWords(one: readonly string[], other: readonly string[]) {
  let previous = new Uint32Array(other.length + 1);
  for (const word of one) {
    const current = new Uint32Array(other.length + 1);
    for (const [index, against] of other.entries())
      current[index + 1] =
        word === against ? previous[index]! + 1 : Math.max(previous[index + 1]!, current[index]!);
    previous = current;
  }
  return previous[other.length]!;
}

export function mostlyTheSame({ words: one }: LongFunction, { words: other }: LongFunction) {
  const half = (one.length + other.length) / 2;
  return (
    Math.min(one.length, other.length) >= alike * half && sharedWords(one, other) >= alike * half
  );
}
