import { matchesGlob, relative, resolve } from "node:path";
import { memberName, nodeName, type Node, type Rule } from "./ast.ts";
import { importBoundaries, memberBoundaries } from "./import-boundary-table.ts";

const root = resolve(import.meta.dirname, "../..");

const imports = {
  create(context) {
    const filename = relative(root, context.filename)
      .replaceAll("\\", "/")
      // Node's glob walker skips hidden paths. Oxlint can lint files in those paths.
      .replace(/(^|\/)(?=\.[^./])/g, "$1_");
    const boundaries = importBoundaries.filter((boundary) => matchesGlob(filename, boundary.files));

    const members = memberBoundaries.filter(
      ({ files, unless }) => matchesGlob(filename, files) && !matchesGlob(filename, unless),
    );

    function checkMember(node: Node, name: string | undefined) {
      for (const boundary of members) {
        if (name === boundary.name) context.report({ node, message: boundary.message });
      }
    }

    function check(node: Node, source: Node, typeOnly: boolean, names: Node[] = []) {
      if (source.type !== "Literal" || typeof source.value !== "string") return;
      const module = source.value;
      for (const boundary of boundaries) {
        const { unless, mode, message } = boundary;
        if (
          unless &&
          matchesGlob(filename, unless.files) &&
          (unless.modules?.test(module) ?? true)
        ) {
          continue;
        }
        const matches = boundary.modules.test(module);
        if (mode === "allow-only" ? matches : !matches) continue;
        if (mode === "types-only" && typeOnly) continue;

        if (boundary.names) {
          for (const name of names) {
            if (boundary.names.includes(nodeName(name) ?? ""))
              context.report({ node: name, message });
          }
        } else {
          context.report({ node, message });
          return;
        }
      }
    }

    return {
      MemberExpression(node) {
        checkMember(node, memberName(node));
      },
      ObjectPattern(node) {
        for (const property of node.properties) {
          if (property.type === "Property")
            checkMember(property, nodeName(property.key, property.computed));
        }
      },
      ImportDeclaration(node) {
        const specifiers = node.specifiers.filter(
          (specifier) => specifier.type === "ImportSpecifier",
        );
        const typeOnly =
          node.importKind === "type" ||
          (node.specifiers.length > 0 &&
            specifiers.length === node.specifiers.length &&
            specifiers.every((specifier) => specifier.importKind === "type"));
        check(
          node,
          node.source,
          typeOnly,
          specifiers.map((specifier) => specifier.imported),
        );
      },
      ExportNamedDeclaration(node) {
        if (!node.source) return;
        const typeOnly =
          node.exportKind === "type" ||
          (node.specifiers.length > 0 &&
            node.specifiers.every((specifier) => specifier.exportKind === "type"));
        check(
          node,
          node.source,
          typeOnly,
          node.specifiers.map((specifier) => specifier.local),
        );
      },
      ExportAllDeclaration(node) {
        check(node, node.source, node.exportKind === "type");
      },
      ImportExpression(node) {
        check(node, node.source, false);
      },
    };
  },
} satisfies Rule;

export default {
  meta: { name: "import-boundaries" },
  rules: { imports },
};
