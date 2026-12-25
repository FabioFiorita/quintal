import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, matchesGlob, relative, resolve } from "node:path";
import { isUnshadowed, nodeName, type Node, type Rule } from "./ast.ts";
import { importBoundaries } from "./import-boundary-table.ts";

const root = resolve(import.meta.dirname, "../..");

interface WorkspacePackage {
  name: string;
  directory: string;
  exports?: string | Record<string, unknown>;
}

const workspacePath = /^(apps\/[^/]+\/[^/]+|packages\/[^/]+|tooling)(?:\/(.*))?$/;
const packageSpecifier = /^(?<name>(?:@[^/]+\/)?[^@/#:]+)(?:\/(?<subpath>.*))?$/;

function packageNamed(specifier: string) {
  const { name, subpath } = packageSpecifier.exec(specifier)?.groups ?? {};
  return name === undefined ? undefined : { name, subpath };
}
const workspacePackages = globSync("{apps/*/*,packages/*,tooling}/package.json", { cwd: root }).map(
  (file): WorkspacePackage => ({
    ...JSON.parse(readFileSync(resolve(root, file), "utf8")),
    directory: dirname(file).replaceAll("\\", "/"),
  }),
);
const packagesByName = new Map(workspacePackages.map((pkg) => [pkg.name, pkg]));
const packagesByDirectory = new Map(workspacePackages.map((pkg) => [pkg.directory, pkg]));

function linkedPackage(path: string) {
  if (existsSync(path))
    return packagesByDirectory.get(relative(root, realpathSync(path)).replaceAll("\\", "/"));
}

function isPublicSubpath(pkg: WorkspacePackage, subpath: string) {
  const exports = pkg.exports;
  if (!exports || typeof exports === "string") return false;
  const key = `./${subpath}`;
  if (Object.hasOwn(exports, key)) return exports[key] !== null;
  const pattern = Object.keys(exports)
    .filter((entry) => {
      const wildcard = entry.indexOf("*");
      return (
        wildcard !== -1 &&
        key.startsWith(entry.slice(0, wildcard)) &&
        key.endsWith(entry.slice(wildcard + 1))
      );
    })
    .sort((a, b) => b.indexOf("*") - a.indexOf("*") || b.length - a.length)[0];
  return pattern !== undefined && exports[pattern] !== null;
}

function productOf(path: string) {
  return /^apps\/([^/]+)\//.exec(path)?.[1];
}

const imports = {
  create(context) {
    const workspaceFilename = relative(root, context.filename).replaceAll("\\", "/");
    const filename = workspaceFilename
      // Node's glob walker skips hidden paths. Oxlint can lint files in those paths.
      .replace(/(^|\/)(?=\.[^./])/g, "$1_");
    const importerDirectory = workspacePath.exec(workspaceFilename)?.[1];
    const importerProduct = productOf(workspaceFilename);
    const boundaries = importBoundaries.filter((boundary) => matchesGlob(filename, boundary.files));

    function workspaceTarget(module: string) {
      const isFile = /^\.\.?\//.test(module) || isAbsolute(module);
      let pkg: WorkspacePackage | undefined;
      let subpath: string | undefined;
      let directory: string | undefined;
      if (isFile) {
        const path = resolve(dirname(context.filename), module);
        const [, modules, imported] =
          /^(.*\/node_modules)\/(.*)$/.exec(path.replaceAll("\\", "/")) ?? [];
        if (modules !== undefined && imported !== undefined) {
          const specifier = packageNamed(imported);
          if (!specifier) return;
          pkg = linkedPackage(resolve(modules, specifier.name));
          subpath = specifier.subpath;
        } else {
          const [, targetDirectory, pathInPackage] =
            workspacePath.exec(relative(root, path).replaceAll("\\", "/")) ?? [];
          directory = targetDirectory;
          pkg =
            targetDirectory === undefined ? undefined : packagesByDirectory.get(targetDirectory);
          subpath = pathInPackage;
        }
      } else {
        const specifier = packageNamed(module);
        if (!specifier) return;
        pkg =
          (importerDirectory &&
            linkedPackage(resolve(root, importerDirectory, "node_modules", specifier.name))) ||
          linkedPackage(resolve(root, "node_modules", specifier.name)) ||
          packagesByName.get(specifier.name);
        subpath = specifier.subpath;
      }
      return { pkg, subpath, isFile, directory: pkg?.directory ?? directory };
    }

    function checkWorkspaceImport(node: Node, target: ReturnType<typeof workspaceTarget>) {
      if (!target) return false;
      const { pkg, subpath, isFile } = target;
      if (!pkg || pkg.directory === importerDirectory) return false;

      const targetProduct = productOf(pkg.directory);
      if (importerDirectory?.startsWith("packages/") && targetProduct) {
        context.report({
          node,
          message: `${pkg.name} belongs to a product, and packages/ holds code any product can use without it. Keep the product's wording and settings in the product and pass them in.`,
        });
        return true;
      }
      if (importerProduct && targetProduct && importerProduct !== targetProduct) {
        context.report({
          node,
          message: `${pkg.name} belongs to another product. Put code shared by products in packages/.`,
        });
        return true;
      }
      if (subpath && /^src(?:\/|$)/.test(subpath) && (isFile || !isPublicSubpath(pkg, subpath))) {
        context.report({
          node,
          message: `Import ${pkg.name} through its public exports.`,
        });
        return true;
      }
      return false;
    }

    function check(
      node: Node,
      source: Node,
      typeOnly: boolean,
      names: Node[] = [],
      wholeModule = false,
    ) {
      if (source.type !== "Literal" || typeof source.value !== "string") return;
      const module = source.value;
      const target = workspaceTarget(module);
      if (checkWorkspaceImport(node, target)) return;
      for (const boundary of boundaries) {
        const { unless, mode, message } = boundary;
        if (
          unless &&
          matchesGlob(filename, unless.files) &&
          (unless.modules?.test(module) ?? true)
        ) {
          continue;
        }
        const matches =
          boundary.modules.test(module) ||
          (target?.directory && boundary.workspace?.test(target.directory));
        if (mode === "allow-only" ? matches : !matches) continue;
        if (mode === "allow-only" && typeOnly && boundary.types?.test(module)) continue;
        if (mode === "types-only" && typeOnly) continue;
        if (boundary.wholeModule && (typeOnly || !wholeModule)) continue;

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
          node.specifiers.some((specifier) => specifier.type !== "ImportSpecifier") ||
            specifiers.some(
              (specifier) =>
                specifier.importKind !== "type" && nodeName(specifier.imported) === "default",
            ),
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
          node.specifiers.some(
            (specifier) =>
              specifier.exportKind !== "type" && nodeName(specifier.local) === "default",
          ),
        );
      },
      ExportAllDeclaration(node) {
        check(node, node.source, node.exportKind === "type", [], true);
      },
      ImportExpression(node) {
        check(node, node.source, false, [], true);
      },
      CallExpression(node) {
        const [source] = node.arguments;
        if (
          source &&
          nodeName(node.callee) === "require" &&
          isUnshadowed(node.callee, context.sourceCode)
        ) {
          check(node, source, false, [], true);
        }
      },
      TSImportType(node) {
        check(node, node.source, true);
      },
      TSImportEqualsDeclaration(node) {
        if (node.moduleReference.type === "TSExternalModuleReference") {
          check(node, node.moduleReference.expression, node.importKind === "type", [], true);
        }
      },
    };
  },
} satisfies Rule;

export default {
  meta: { name: "import-boundaries" },
  rules: { imports },
};
