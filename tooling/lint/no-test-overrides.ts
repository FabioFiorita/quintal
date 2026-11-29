import { memberName, nodeName, type Node, type Rule, type RuleContext } from "./ast.ts";

const testNames = new Set<string | undefined>(["describe", "suite", "test", "it"]);
const builders = new Set<string | undefined>([
  "each",
  "for",
  "extend",
  "scoped",
  "skipIf",
  "runIf",
]);

function optionValues(
  node: Node,
  sourceCode: RuleContext["sourceCode"],
  seen = new Set<Node>(),
): (string | number)[] {
  if (seen.has(node)) return [];
  seen.add(node);

  if (node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression") {
    return optionValues(node.expression, sourceCode, seen);
  }
  if (node.type === "Identifier") {
    let scope: ReturnType<typeof sourceCode.getScope> | null = sourceCode.getScope(node);
    for (; scope; scope = scope.upper) {
      const variable = scope.set.get(node.name);
      if (!variable) continue;
      const definition = variable.defs[0];
      if (
        definition?.node.type === "VariableDeclarator" &&
        definition.node.id.type === "Identifier" &&
        definition.parent?.type === "VariableDeclaration" &&
        definition.parent.kind === "const" &&
        definition.node.init
      ) {
        return optionValues(definition.node.init, sourceCode, seen);
      }
      break;
    }
  }
  if (node.type === "Literal" && typeof node.value === "number") return [node.value];
  if (node.type !== "ObjectExpression") return [];

  return node.properties.flatMap((property) => {
    if (property.type === "SpreadElement") return optionValues(property.argument, sourceCode, seen);
    const key = nodeName(property.key, property.computed);
    return key === undefined ? [] : [key];
  });
}

export default {
  create(context) {
    const tests = new Set(testNames);
    const namespaces = new Set<string | undefined>();
    const viNames = new Set<string | undefined>(["vi", "vitest"]);
    const optionsFrom = (args: Node[]) =>
      args.flatMap((arg) => optionValues(arg, context.sourceCode));

    function isTest(callee: Node): boolean {
      if (callee.type === "MemberExpression") {
        if (namespaces.has(nodeName(callee.object))) return testNames.has(memberName(callee));
        return isTest(callee.object);
      }
      if (callee.type === "CallExpression") return isTest(callee.callee);
      if (callee.type === "TaggedTemplateExpression") return isTest(callee.tag);
      return tests.has(nodeName(callee));
    }

    return {
      ImportDeclaration(node) {
        if (node.source.value !== "vitest") return;
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportNamespaceSpecifier") {
            namespaces.add(specifier.local.name);
          }
          if (specifier.type === "ImportSpecifier") {
            const imported = nodeName(specifier.imported);
            if (testNames.has(imported)) tests.add(specifier.local.name);
            if (imported === "vi" || imported === "vitest") viNames.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        const { callee, arguments: args } = node;
        const method = memberName(callee);
        if (callee.type === "MemberExpression" && method === "setConfig") {
          const owner = callee.object;
          const ownerMember = memberName(owner);
          const isVitest =
            viNames.has(nodeName(owner)) ||
            (owner.type === "MemberExpression" &&
              namespaces.has(nodeName(owner.object)) &&
              (ownerMember === "vi" || ownerMember === "vitest"));
          if (
            isVitest &&
            optionsFrom(args).some(
              (key) => key === "testTimeout" || key === "hookTimeout" || key === "retry",
            )
          ) {
            context.report({
              node,
              message:
                "Use the shared test settings and wait for code to finish deterministically.",
            });
          }
          return;
        }

        if (!isTest(callee)) return;
        const isBuilder = builders.has(method);
        const options = optionsFrom(args.slice(1));
        if (
          method === "skipIf" ||
          method === "runIf" ||
          (!isBuilder && options.some((key) => key === "only" || key === "skip" || key === "todo"))
        ) {
          context.report({ node, message: "Run every test and suite unconditionally." });
        }
        if (
          !isBuilder &&
          options.some(
            (option) => typeof option === "number" || option === "timeout" || option === "retry",
          )
        ) {
          context.report({
            node,
            message:
              "Use the shared timeout and retry settings. Synchronize with the code under test.",
          });
        }
      },
    };
  },
} satisfies Rule;
