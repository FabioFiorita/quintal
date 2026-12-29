import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { nodeName, type Node, type Rule } from "./ast.ts";

const platformFile = /\.(?<system>ios|android)\.(?<extension>tsx?)$/;
const other = { ios: "android", android: "ios" } as const;
const extensions = ["ts", "tsx"];

function half(path: string, system: keyof typeof other) {
  return extensions.map((extension) => `${path}.${system}.${extension}`).find(existsSync);
}

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/** The name and the parameters' types of each export, which is all a screen sees of the file. */
function exportedShape(source: string) {
  const functions = source.matchAll(
    /^export (?:async )?function (?<name>\w+)(?<generics><[^(]*>)?\((?<parameters>[\s\S]*?)\)(?:: [^{]+)? \{$/gm,
  );
  const shapes = new Map<string, string>();
  for (const { groups } of functions) {
    const { name = "", generics = "", parameters = "" } = groups ?? {};
    const types = flat(parameters)
      .replace(/^\{[^{}]*\}:/, "props:")
      .replace(/^\w+:/, "props:");
    shapes.set(name, flat(`${generics}(${types.replace(/,$/, "")})`));
  }
  for (const [, name = "", type = ""] of source.matchAll(/^export const (\w+)(?:: ([^=]+))?/gm))
    shapes.set(name, flat(type));
  return shapes;
}

const pairs = {
  create(context) {
    const file = context.filename.replaceAll("\\", "/");
    const system = platformFile.exec(file)?.groups?.system as keyof typeof other | undefined;

    function checkImport(node: Node, source: Node | null) {
      if (source?.type !== "Literal" || typeof source.value !== "string") return;
      const module = source.value;
      if (!module.startsWith(".")) return;
      if (platformFile.test(module)) {
        context.report({
          node,
          message: `Import "${module.replace(platformFile, "")}", with no extension, so each phone gets its own file.`,
        });
        return;
      }
      if (/\.\w+$/.test(module.replace(/\.types$/, ""))) return;
      const path = resolve(dirname(file), module);
      if (half(path, "ios") ?? half(path, "android")) return;
      context.report({
        node,
        message:
          "Write the file's extension. Only a file with an .ios and an .android version is imported without one.",
      });
    }

    return {
      Program(node) {
        if (!system) return;
        const sibling = half(file.replace(platformFile, ""), other[system]);
        if (!sibling) {
          context.report({
            node,
            message: `This file has no .${other[system]} version, so the other phone can't open the screens that use it. Add one with the same exports and props.`,
          });
          return;
        }
        const own = exportedShape(context.sourceCode.text);
        const beside = exportedShape(readFileSync(sibling, "utf8"));
        const different = [...new Set([...own.keys(), ...beside.keys()])].filter(
          (name) => own.get(name) !== beside.get(name),
        );
        if (different.length === 0) return;
        context.report({
          node,
          message: `${different.join(", ")} differ from the .${other[system]} version. TypeScript reads only the .ios file, so both must export the same names and take the same props. Put the props in a .types.ts file both import.`,
        });
      },
      ImportDeclaration(node) {
        checkImport(node, node.source);
      },
      ExportNamedDeclaration(node) {
        checkImport(node, node.source);
      },
      ExportAllDeclaration(node) {
        checkImport(node, node.source);
      },
    };
  },
} satisfies Rule;

const systemParts: Record<string, Record<string, string>> = {
  Stack: { Toolbar: "HeaderActions or SelectionBar" },
  Link: { Menu: "HoldMenu", Trigger: "HoldMenu", Preview: "HoldMenu" },
};

const headerButtons = new Set<string | undefined>([
  "headerLeft",
  "headerRight",
  "unstable_headerLeftItems",
  "unstable_headerRightItems",
]);

const sharedParts = {
  create(context) {
    if (platformFile.test(context.filename)) return {};
    return {
      JSXMemberExpression(node) {
        if (node.object.type !== "JSXIdentifier") return;
        const instead = systemParts[node.object.name]?.[node.property.name];
        if (!instead) return;
        context.report({
          node,
          message: `${node.object.name}.${node.property.name} draws nothing on Android. Use ${instead} from src/ui, which has a version for each phone.`,
        });
      },
      Property(node) {
        if (!headerButtons.has(nodeName(node.key, node.computed))) return;
        if (nodeName(node.value) === "undefined") return;
        context.report({
          node,
          message:
            "Put header buttons in HeaderActions from src/ui. It gives the iPhone the system's own bar buttons and menus, and Android ours.",
        });
      },
    };
  },
} satisfies Rule;

export default {
  meta: { name: "platform-rules" },
  rules: { pairs, "shared-parts": sharedParts },
};
