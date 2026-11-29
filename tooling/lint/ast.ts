import type { RuleTester } from "oxlint/plugins-dev";

export type Rule = Parameters<RuleTester["run"]>[1];
export type RuleContext = Parameters<NonNullable<Rule["create"]>>[0];
export type Node = Parameters<RuleContext["sourceCode"]["getScope"]>[0];

export function nodeName(node: Node, computed = false): string | undefined {
  if (node.type === "Identifier" && !computed) return node.name;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
}

export function memberName(node: Node): string | undefined {
  if (node.type === "MemberExpression") return nodeName(node.property, node.computed);
}

export function isUnshadowed(node: Node, sourceCode: RuleContext["sourceCode"]): boolean {
  if (node.type !== "Identifier") return false;
  let scope: ReturnType<typeof sourceCode.getScope> | null = sourceCode.getScope(node);
  for (; scope; scope = scope.upper) {
    const variable = scope.set.get(node.name);
    if (variable) return variable.defs.length === 0;
  }
  return true;
}
