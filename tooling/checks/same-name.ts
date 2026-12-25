import { isFunction } from "./code-shape.ts";
import { withoutTypeWrappers, type Node, type ParsedFile } from "./syntax.ts";

const fewestWords = 60;
const alike = 0.8;

export interface NamedFunction {
  name: string;
  start: number;
  end: number;
  words: string[];
}

const wordsOf = (text: string) =>
  text
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
    .replace(/tastik|capshug/gi, "product")
    .match(/[\w$]+|"[^"\n]*"|[^\s\w]/g) ?? [];

function declaredFunctions(node: Node | null): { name: string; node: Node }[] {
  if (node?.type === "ExportNamedDeclaration") return declaredFunctions(node.declaration);
  if (node?.type === "FunctionDeclaration") return node.id ? [{ name: node.id.name, node }] : [];
  if (node?.type !== "VariableDeclaration") return [];
  return node.declarations.flatMap((declaration) =>
    declaration.id.type === "Identifier" &&
    declaration.init &&
    isFunction(withoutTypeWrappers(declaration.init))
      ? [{ name: declaration.id.name, node: declaration }]
      : [],
  );
}

export function namedFunctions({ program, source }: ParsedFile): NamedFunction[] {
  return program.body
    .flatMap(declaredFunctions)
    .map(({ name, node: { start, end } }) => {
      return { name, start, end, words: wordsOf(source.slice(start, end)) };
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

export function mostlyTheSame({ words: one }: NamedFunction, { words: other }: NamedFunction) {
  const half = (one.length + other.length) / 2;
  return (
    Math.min(one.length, other.length) >= alike * half && sharedWords(one, other) >= alike * half
  );
}
