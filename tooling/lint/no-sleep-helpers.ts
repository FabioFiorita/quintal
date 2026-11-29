import { memberName, nodeName, type Rule } from "./ast.ts";

const sleepHelpers = new Set<string | undefined>([
  "sleep",
  "delay",
  "waitForTimeout",
  "waitForMilliseconds",
]);

export default {
  create(context) {
    const helpers = new Set(sleepHelpers);
    return {
      ImportDeclaration(node) {
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            sleepHelpers.has(nodeName(specifier.imported))
          ) {
            helpers.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        if (helpers.has(nodeName(node.callee)) || helpers.has(memberName(node.callee))) {
          context.report({
            node,
            message: "Await the event the code emits or advance fake timers instead of sleeping.",
          });
        }
      },
    };
  },
} satisfies Rule;
