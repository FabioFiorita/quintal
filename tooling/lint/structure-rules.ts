import { memberName, nodeName, type Node, type Rule } from "./ast.ts";

const componentName = /^[A-Z]/;
const hookName = /^use[A-Z]/;

function declaredFunction(statement: Node) {
  const declaration =
    statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration"
      ? statement.declaration
      : statement;
  return declaration?.type === "FunctionDeclaration" ? declaration : undefined;
}

export const mainComponentFirst = {
  create(context) {
    return {
      Program(node) {
        const functions = node.body.flatMap((statement) => {
          const declaration = declaredFunction(statement);
          const name = declaration?.id?.name;
          return declaration && name !== undefined
            ? [{ declaration, name, exported: declaration !== statement }]
            : [];
        });
        const exported = functions.filter(
          (entry) => entry.exported && componentName.test(entry.name),
        );
        const [main] = exported;
        if (!main || exported.length > 1) return;
        const [first] = functions;
        if (!first || first.exported) return;
        context.report({
          node: first.declaration,
          message: `Put ${main.name}, the component this file is named for, above its private parts. Whoever opens the file, person or agent, then reads what it does first, and ${first.name} and the other parts follow in the order ${main.name} uses them.`,
        });
      },
    };
  },
} satisfies Rule;

export const maximumHooks = 12;

export const componentHooks = {
  create(context) {
    const open: { node: Node; name: string; hooks: number }[] = [];
    return {
      FunctionDeclaration(node) {
        const name = node.id?.name;
        if (name !== undefined && componentName.test(name)) open.push({ node, name, hooks: 0 });
      },
      CallExpression(node) {
        const current = open.at(-1);
        const callee = nodeName(node.callee) ?? memberName(node.callee);
        if (current && callee !== undefined && hookName.test(callee)) current.hooks += 1;
      },
      "FunctionDeclaration:exit"(node) {
        if (open.at(-1)?.node !== node) return;
        const { name, hooks } = open.pop()!;
        if (hooks <= maximumHooks) return;
        context.report({
          node,
          message: `${name} calls ${hooks} hooks, and ${maximumHooks} is the most one component may call. It is doing several jobs. Give each job its own hook or component, named for what it does, in a file beside this one, and let ${name} put them together.`,
        });
      },
    };
  },
} satisfies Rule;

const arithmetic = new Set(["+", "-"]);
const versionMessage =
  "Read the version from what the server or @<product>/client answered. When a version changes is the server's rule, and a screen that adds to it by hand goes wrong the day that rule changes. Put the calculation in the product's client or contracts, next to the rule.";

function isVersion(node: Node) {
  return (nodeName(node) ?? memberName(node)) === "version";
}

export const noVersionMath = {
  create(context) {
    return {
      BinaryExpression(node) {
        if (!arithmetic.has(node.operator)) return;
        if (isVersion(node.left) || isVersion(node.right))
          context.report({ node, message: versionMessage });
      },
      UpdateExpression(node) {
        if (isVersion(node.argument)) context.report({ node, message: versionMessage });
      },
    };
  },
} satisfies Rule;

export const errorsInOneCall = {
  create(context) {
    return {
      Property(node) {
        const { key, value } = node;
        if (key.type !== "Literal" || typeof key.value !== "number") return;
        if (value.type !== "MemberExpression" || !value.computed) return;
        if (value.property.type !== "Literal" || value.property.value !== key.value) return;
        context.report({
          node,
          message:
            "Write ...errors(400, 401) once, with every status the route answers, instead of one line per status. Each feature's routes/shared.ts makes errors with errorAnswers from @quintal/api/server.",
        });
      },
    };
  },
} satisfies Rule;

const comparisons = new Set(["==", "===", "!=", "!=="]);
const planEnded = "subscription_required";
const planEndedMessage =
  "Ask whether the plan ended with requiresSubscription(error) from @quintal/subscriptions/client.";

function isPlanEnded(node: Node) {
  return node.type === "Literal" && node.value === planEnded;
}

function readsRefusal(node: Node): boolean {
  if (node.type === "ChainExpression") return readsRefusal(node.expression);
  return memberName(node) === "body";
}

export const refusalReaders = {
  create(context) {
    return {
      MemberExpression(node) {
        if (memberName(node) !== "error" || !readsRefusal(node.object)) return;
        context.report({
          node,
          message:
            "Ask with refusedWith(error, \"<code>\") from the product's client. It knows the product's codes, so a misspelled one doesn't compile. To choose words by code, switch on refusal(error)?.error.",
        });
      },
      BinaryExpression(node) {
        if (!comparisons.has(node.operator)) return;
        if (!isPlanEnded(node.left) && !isPlanEnded(node.right)) return;
        context.report({ node, message: planEndedMessage });
      },
      CallExpression(node) {
        if (nodeName(node.callee) !== "refusedWith" || !node.arguments.some(isPlanEnded)) return;
        context.report({ node, message: planEndedMessage });
      },
    };
  },
} satisfies Rule;

const base64UrlSwaps = new Set(["+-", "-+", "/_", "_/"]);
const replaceCall = /^replace(?:All)?$/;
const cutCall = /^(?:slice|substring|substr)$/;

function isNumber(node: Node | undefined, value: number) {
  return node?.type === "Literal" && node.value === value;
}

function replacedText(node: Node | undefined) {
  if (node?.type !== "Literal") return undefined;
  if ("regex" in node) return node.regex.pattern.replace("\\", "");
  return typeof node.value === "string" ? node.value : undefined;
}

function isTextLimit(node: Node | undefined): boolean {
  if (node?.type === "BinaryExpression") return isTextLimit(node.left);
  return (
    node?.type === "MemberExpression" &&
    /limits$/i.test(nodeName(node.object) ?? "") &&
    (memberName(node) ?? "").endsWith("Length")
  );
}

export const writtenByHand = {
  create(context) {
    const toThousandths =
      "Use toThousandths from @quintal/api/contracts/rules, so every amount is rounded the same way.";
    return {
      BinaryExpression(node) {
        const { left, operator, right } = node;
        if (operator !== "/" || !isNumber(right, 1000)) return;
        if (left.type !== "CallExpression" || memberName(left.callee) !== "round") return;
        const [rounded] = left.arguments;
        if (rounded?.type !== "BinaryExpression" || !isNumber(rounded.right, 1000)) return;
        context.report({ node, message: toThousandths });
      },
      CallExpression(node) {
        const called = memberName(node.callee) ?? "";
        const [first, second] = node.arguments;
        if (called === "toFixed" && isNumber(first, 3)) {
          context.report({ node, message: toThousandths });
        }
        if (cutCall.test(called) && isNumber(first, 0) && isTextLimit(second)) {
          context.report({
            node,
            message:
              "This can cut an emoji in half. Use cutBetweenCharacters(text, limit) from @quintal/api/contracts/rules.",
          });
        }
        if (
          replaceCall.test(called) &&
          base64UrlSwaps.has(`${replacedText(first)}${replacedText(second)}`)
        ) {
          context.report({
            node,
            message: "Use toBase64Url and fromBase64Url from @quintal/auth/contracts.",
          });
        }
      },
    };
  },
} satisfies Rule;

export default {
  meta: { name: "structure-rules" },
  rules: {
    "main-component-first": mainComponentFirst,
    "component-hooks": componentHooks,
    "no-version-math": noVersionMath,
    "errors-in-one-call": errorsInOneCall,
    "refusal-readers": refusalReaders,
    "written-by-hand": writtenByHand,
  },
};
