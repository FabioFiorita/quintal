import { nodeName, type Rule } from "./ast.ts";

export default {
  create(context) {
    return {
      CallExpression(node) {
        if (nodeName(node.callee) !== "expect") return;
        if (node.arguments[0]?.type !== "AwaitExpression") return;
        context.report({
          node,
          message:
            "The page may still be changing. Poll it: await expect.poll(() => locator.count()).toBe(1). Read anything that isn't the page into a const first.",
        });
      },
    };
  },
} satisfies Rule;
