import { memberName, nodeName, type Node, type Rule } from "./ast.ts";

const manualMemos = new Set<string | undefined>(["useMemo", "useCallback", "memo"]);
const memoDirectives = new Set<string | null | undefined>([
  "use memo",
  "use no memo",
  "use no forget",
]);
const manualMemoMessage =
  "Write the plain value, function or component. The React Compiler memoizes this code, and useMemo, useCallback and memo only repeat that work by hand.";
const memoDirectiveMessage =
  "Drop the directive and restructure the code until the React Compiler compiles it on its own. Opting in or out by hand hides the problem the compiler found.";

export const noManualMemo = {
  create(context) {
    const reactNames = new Set<string | undefined>(["React"]);
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react") return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") reactNames.add(specifier.local.name);
          else if (manualMemos.has(nodeName(specifier.imported)))
            context.report({ node: specifier, message: manualMemoMessage });
        }
      },
      MemberExpression(node) {
        if (manualMemos.has(memberName(node)) && reactNames.has(nodeName(node.object)))
          context.report({ node, message: manualMemoMessage });
      },
      ExpressionStatement(node) {
        if ("directive" in node && memoDirectives.has(node.directive))
          context.report({ node, message: memoDirectiveMessage });
      },
    };
  },
} satisfies Rule;

const hookName = /^use[A-Z]/;
const hookCallee = /^use(?:[A-Z]|$)/;

function functionName(node: Node) {
  if (node.type === "FunctionDeclaration") return node.id?.name;
  const parent = (node as { parent?: Node }).parent;
  if (parent?.type === "VariableDeclarator" && parent.init === node) return nodeName(parent.id);
}

export const noHooklessUseFunction = {
  create(context) {
    const callsHook: boolean[] = [];

    const enter = () => {
      callsHook.push(false);
    };
    const exit = (node: Node) => {
      const isHook = callsHook.pop();
      const name = functionName(node);
      if (isHook || name === undefined || !hookName.test(name)) return;
      context.report({
        node,
        message: `${name} calls no hooks, so the React Compiler skips it and its callers must still follow the rules of hooks. Name it as the plain function it is, without use, or call the hook it depends on inside it.`,
      });
    };

    return {
      FunctionDeclaration: enter,
      FunctionExpression: enter,
      ArrowFunctionExpression: enter,
      "FunctionDeclaration:exit": exit,
      "FunctionExpression:exit": exit,
      "ArrowFunctionExpression:exit": exit,
      CallExpression(node) {
        const callee = nodeName(node.callee) ?? memberName(node.callee);
        if (callee !== undefined && hookCallee.test(callee) && callsHook.length > 0)
          callsHook[callsHook.length - 1] = true;
      },
    };
  },
} satisfies Rule;
