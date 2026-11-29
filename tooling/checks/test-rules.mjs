const testApis = ["describe", "suite", "test", "it"];
const testBuilders = ["each", "for", "extend", "scoped", "skipIf", "runIf"];
const globals = ["globalThis", "global", "window", "self"];
const sleepHelpers = new Set(["sleep", "delay", "waitForTimeout", "waitForMilliseconds"]);

function name(node, computed = false) {
  if (node.type === "Identifier" && !computed) return node.name;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
}

function memberName(node) {
  return node.type === "MemberExpression" ? name(node.property, node.computed) : undefined;
}

function optionValues(node, sourceCode, seen = new Set()) {
  if (seen.has(node)) return [];
  seen.add(node);

  if (node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression") {
    return optionValues(node.expression, sourceCode, seen);
  }
  if (node.type === "Identifier") {
    for (let scope = sourceCode.getScope(node); scope; scope = scope.upper) {
      const variable = scope.set.get(node.name);
      if (!variable) continue;
      const definition = variable.defs[0];
      if (
        definition?.node.type === "VariableDeclarator" &&
        definition.node.id.type === "Identifier" &&
        definition.parent?.kind === "const" &&
        definition.node.init
      ) {
        return optionValues(definition.node.init, sourceCode, seen);
      }
      break;
    }
  }
  if (node.type === "Literal" && typeof node.value === "number") {
    return [node.value];
  }
  if (node.type !== "ObjectExpression") return [];
  return node.properties.flatMap((property) =>
    property.type === "SpreadElement"
      ? optionValues(property.argument, sourceCode, seen)
      : [name(property.key, property.computed)],
  );
}

function globalMember(node, members) {
  return (
    members.includes(name(node)) ||
    (node.type === "MemberExpression" &&
      globals.includes(name(node.object)) &&
      members.includes(memberName(node)))
  );
}

export default {
  meta: { name: "test-rules" },
  rules: {
    "no-test-overrides": {
      create(context) {
        const tests = new Set(testApis);
        const namespaces = new Set();
        const vi = new Set(["vi", "vitest"]);
        const optionsFrom = (args) => args.flatMap((arg) => optionValues(arg, context.sourceCode));

        function isTest(callee) {
          if (callee.type === "MemberExpression") {
            return namespaces.has(name(callee.object))
              ? testApis.includes(memberName(callee))
              : isTest(callee.object);
          }
          if (callee.type === "CallExpression") return isTest(callee.callee);
          if (callee.type === "TaggedTemplateExpression") return isTest(callee.tag);
          return tests.has(name(callee));
        }

        return {
          ImportDeclaration(node) {
            if (node.source.value !== "vitest") return;
            for (const specifier of node.specifiers) {
              if (specifier.type === "ImportNamespaceSpecifier") {
                namespaces.add(specifier.local.name);
              }
              if (specifier.type !== "ImportSpecifier") continue;
              const imported = name(specifier.imported);
              if (testApis.includes(imported)) tests.add(specifier.local.name);
              if (imported === "vi" || imported === "vitest") vi.add(specifier.local.name);
            }
          },
          CallExpression(node) {
            const { callee, arguments: args } = node;
            const method = memberName(callee);
            if (method === "setConfig") {
              const owner = callee.object;
              const isVitest =
                vi.has(name(owner)) ||
                (owner.type === "MemberExpression" &&
                  namespaces.has(name(owner.object)) &&
                  ["vi", "vitest"].includes(memberName(owner)));
              if (
                isVitest &&
                optionsFrom(args).some((key) =>
                  ["testTimeout", "hookTimeout", "retry"].includes(key),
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
            const options = optionsFrom(args.slice(1));
            if (
              ["skipIf", "runIf"].includes(method) ||
              (!testBuilders.includes(method) &&
                options.some((key) => ["only", "skip", "todo"].includes(key)))
            ) {
              context.report({ node, message: "Run every test and suite unconditionally." });
            }
            if (
              !testBuilders.includes(method) &&
              options.some(
                (option) => typeof option === "number" || ["timeout", "retry"].includes(option),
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
    },
    "no-sleep-helpers": {
      create(context) {
        const helpers = new Set(sleepHelpers);
        return {
          ImportDeclaration(node) {
            for (const specifier of node.specifiers) {
              if (
                specifier.type === "ImportSpecifier" &&
                sleepHelpers.has(name(specifier.imported))
              ) {
                helpers.add(specifier.local.name);
              }
            }
          },
          CallExpression(node) {
            if (helpers.has(name(node.callee)) || helpers.has(memberName(node.callee))) {
              context.report({
                node,
                message:
                  "Await the event the code emits or advance fake timers instead of sleeping.",
              });
            }
          },
        };
      },
    },
    "no-wall-clock": {
      create(context) {
        const message = "Pass the time in as a value or read it from Vitest's fake clock.";
        return {
          NewExpression(node) {
            if (node.arguments.length === 0 && globalMember(node.callee, ["Date"])) {
              context.report({ node, message });
            }
          },
          CallExpression(node) {
            if (globalMember(node.callee, ["Date"])) context.report({ node, message });
          },
          MemberExpression(node) {
            if (
              memberName(node) === "now" &&
              node.object.type === "MemberExpression" &&
              globalMember(node.object, ["Date", "performance"])
            ) {
              context.report({ node, message });
            }
          },
        };
      },
    },
  },
};
