import { memberName, type Node, type Rule } from "./ast.ts";

const isNode = (value: unknown): value is Node =>
  typeof value === "object" && value !== null && "type" in value;

function textsIn(node: Node): unknown[] {
  if (node.type === "Literal") return [node.value];
  return Object.entries(node)
    .filter(([key]) => key !== "parent")
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .filter(isNode)
    .flatMap(textsIn);
}

export default {
  create(context) {
    return {
      CallExpression(node) {
        const [table] = node.arguments;
        const name = memberName(node.callee);
        if (!table || (name !== "each" && name !== "for")) return;
        const texts = textsIn(table);
        if (texts.includes("en") && texts.includes("pt-BR")) {
          context.report({
            node: table,
            message:
              "Delete one of the two languages. A second one runs the same screen code, and a missing translation already fails the typecheck. When the language changes what the code does, such as a decimal comma, test that case alone.",
          });
        }
      },
    };
  },
} satisfies Rule;
