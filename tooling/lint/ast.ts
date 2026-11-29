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
