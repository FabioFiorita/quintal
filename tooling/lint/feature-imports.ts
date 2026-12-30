import { relative, resolve } from "node:path";
import type { Node, Rule } from "./ast.ts";

const root = resolve(import.meta.dirname, "../..");

/** What each feature of a server may use. A pair goes one way, and none may lead back to its start. */
export const featureImports: Record<string, Record<string, readonly string[]>> = {
  "apps/capshug/server": {
    accounts: ["medicines"],
    achievements: ["medicines", "reports"],
    imports: ["medicines"],
    reminders: ["medicines"],
    reports: ["medicines"],
    rhythm: ["medicines", "reports"],
    widgets: ["medicines"],
  },
  "apps/porcelain/daemon": {
    agents: ["comments", "heads"],
    claims: ["heads", "repository"],
    comments: ["claims", "evidence", "heads"],
    door: ["account", "media"],
    media: ["evidence", "topics"],
    repository: ["heads"],
    samples: ["heads"],
    topics: ["comments", "heads", "repository"],
  },
  "apps/tastik/server": {
    accounts: ["lists"],
    assistants: ["attachments", "lists", "live"],
    attachments: ["lists"],
    imports: ["lists"],
    live: ["lists"],
    sharing: ["lists", "live"],
    widgets: ["lists"],
  },
};

const featureFile = /^(apps\/[^/]+\/[^/]+)\/src\/features\/([^/]+)\/(.+)$/;

function placeOf(path: string) {
  const [, server, feature, file] = featureFile.exec(path.replaceAll("\\", "/")) ?? [];
  return server === undefined || feature === undefined || file === undefined
    ? undefined
    : { server, feature, file };
}

/** A daemon's files are named for what they do, so its features have no domain.ts to go through. */
const isDaemon = (server: string) => server.endsWith("/daemon");

const named = (file: string, name: string) => file.split("/").at(-1) === name;

export function featureImportProblem(from: string, to: string) {
  const user = placeOf(from);
  const used = placeOf(to);
  if (!user || used?.server !== user.server || used.feature === user.feature) return;
  const allowed = featureImports[user.server];
  if (!allowed) return;
  const isStore = named(user.file, "store.ts") || named(user.file, "tables.ts");
  if (isStore && named(used.file, "tables.ts")) return;
  if (!allowed[user.feature]?.includes(used.feature)) {
    return `The ${user.feature} feature doesn't use ${used.feature}. When a change or a screen needs both, put them together in src/actions, so it is always complete, and call that from the route or the job. If ${user.feature} really builds on ${used.feature}, add the pair to tooling/lint/feature-imports.ts; a pair never goes both ways.`;
  }
  if (isDaemon(user.server)) return;
  if (named(used.file, "domain.ts") || (isStore && named(used.file, "store.ts"))) return;
  return `Use ${used.feature} through its domain.ts, and export there what others need. Only a store.ts reads another feature's store.ts or tables.ts.`;
}

export function pairsInCircles(table: Record<string, readonly string[]>) {
  const reaches = (from: string, to: string, seen = new Set<string>()): boolean =>
    (table[from] ?? []).some(
      (next) => next === to || (!seen.has(next) && reaches(next, to, seen.add(next))),
    );
  return Object.keys(table).filter((feature) => reaches(feature, feature));
}

const features = {
  create(context) {
    const filename = relative(root, context.filename);
    if (/\.(?:spec|testing)\.ts$/.test(filename) || !placeOf(filename)) return {};
    function check(node: Node, source: Node | null) {
      if (source?.type !== "Literal" || typeof source.value !== "string") return;
      if (!source.value.startsWith(".")) return;
      const target = relative(root, resolve(root, filename, "..", source.value));
      const message = featureImportProblem(filename, target);
      if (message) context.report({ node, message });
    }
    return {
      ImportDeclaration: (node) => check(node, node.source),
      ExportNamedDeclaration: (node) => check(node, node.source),
      ExportAllDeclaration: (node) => check(node, node.source),
      ImportExpression: (node) => check(node, node.source),
      TSImportType: (node) => check(node, node.source),
    };
  },
} satisfies Rule;

export default { meta: { name: "feature-imports" }, rules: { features } };
