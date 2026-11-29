import { memberName, nodeName, type Node, type Rule } from "./ast.ts";

const globals = new Set<string | undefined>(["globalThis", "global", "window", "self"]);
const message = "Pass the time in as a value or read it from Vitest's fake clock.";

function globalName(node: Node): string | undefined {
  if (node.type === "MemberExpression" && globals.has(nodeName(node.object))) {
    return memberName(node);
  }
  return nodeName(node);
}

export default {
  create(context) {
    return {
      NewExpression(node) {
        if (node.arguments.length === 0 && globalName(node.callee) === "Date") {
          context.report({ node, message });
        }
      },
      CallExpression(node) {
        if (globalName(node.callee) === "Date") context.report({ node, message });
      },
      MemberExpression(node) {
        if (memberName(node) !== "now" || node.object.type !== "MemberExpression") return;
        const clock = globalName(node.object);
        if (clock === "Date" || clock === "performance") context.report({ node, message });
      },
    };
  },
} satisfies Rule;
