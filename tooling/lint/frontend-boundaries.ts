import { nodeName, type Node, type Rule } from "./ast.ts";

const uiVendor = /^(?:@ui-sdk\/react|cn|class-variance-authority|lucide-react)(?:\/|$)/;
const effectHooks = new Set(["useEffect", "useLayoutEffect"]);
const memoHooks = new Set(["useMemo", "useCallback"]);

export const imports = {
  create(context) {
    const path = context.filename.replaceAll("\\", "/");
    const app = /(?:^|\/)apps\/[^/]+\/(web|mobile)\/(.*)$/.exec(path);
    if (!app) return {};
    const [, platform, relative] = app;
    const outsideUi = platform === "web" && !relative.startsWith("src/ui/");
    const outsideHooks = !relative.startsWith("src/ui/hooks/");

    function checkVendor(source: Node, node: Node) {
      if (outsideUi && uiVendor.test(nodeName(source) ?? "")) {
        context.report({
          node,
          message:
            "Import the web app's components from src/ui. Only src/ui may import UI vendors.",
        });
      }
    }

    function checkHook(source: Node, hook: Node) {
      if (!outsideHooks || nodeName(source) !== "react") return;
      const name = nodeName(hook) ?? "";
      if (effectHooks.has(name)) {
        context.report({
          node: hook,
          message:
            "Derive during render, use TanStack Query for server data, put user actions in an event handler, or use useSyncExternalStore for outside state. Put necessary effects in src/ui/hooks.",
        });
      }
      if (memoHooks.has(name)) {
        context.report({
          node: hook,
          message: "Derive during render. The React Compiler memoizes values and callbacks.",
        });
      }
    }

    return {
      ImportDeclaration(node) {
        checkVendor(node.source, node);
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier") checkHook(node.source, specifier.imported);
        }
      },
      ImportExpression(node) {
        checkVendor(node.source, node);
      },
      ExportNamedDeclaration(node) {
        if (!node.source) return;
        checkVendor(node.source, node);
        for (const specifier of node.specifiers) checkHook(node.source, specifier.local);
      },
      ExportAllDeclaration(node) {
        checkVendor(node.source, node);
      },
    };
  },
} satisfies Rule;

export default {
  meta: { name: "frontend-boundaries" },
  rules: { imports },
};
