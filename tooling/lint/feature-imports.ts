import { relative, resolve } from "node:path";
import type { Node, Rule } from "./ast.ts";

const root = resolve(import.meta.dirname, "../..");

/** What each feature of a server or a client may use. A pair goes one way, and none may lead back to its start. */
export const featureImports: Record<string, Record<string, readonly string[]>> = {
  "apps/capshug/client": {
    history: ["medicines"],
    medicines: ["doses"],
    offline: ["doses"],
    onboarding: ["medicines"],
  },
  "apps/capshug/server": {
    accounts: ["medicines"],
    achievements: ["medicines", "reports"],
    imports: ["medicines"],
    reminders: ["medicines"],
    reports: ["medicines"],
    rhythm: ["medicines", "reports"],
    widgets: ["medicines"],
  },
  "apps/porcelain/client": {
    approval: ["changes", "claims"],
    asking: ["account", "agents"],
    changes: ["account", "code", "topics"],
    claims: ["changes"],
    comments: ["agents", "approval", "changes", "topics"],
    samples: ["code"],
  },
  "apps/porcelain/daemon": {
    agents: ["comments", "heads"],
    claims: ["heads", "repository"],
    comments: ["claims", "evidence", "heads"],
    kept: ["account"],
    repository: ["heads"],
    samples: ["heads"],
    topics: ["comments", "heads", "repository"],
  },
  "apps/porcelain/server": {
    links: ["computers"],
    reviews: ["computers"],
  },
  "apps/tastik/client": {
    assistants: ["lists"],
    imports: ["lists"],
    live: ["lists"],
    offline: ["lists", "live"],
    onboarding: ["lists"],
    sharing: ["lists"],
    subscription: ["lists", "onboarding"],
    widgets: ["lists"],
  },
  "apps/tastik/server": {
    accounts: ["lists"],
    assistants: ["attachments", "lists"],
    attachments: ["lists"],
    imports: ["lists"],
    live: ["lists"],
    sharing: ["lists", "live"],
    widgets: ["lists"],
  },
};

const featureFile = /^(apps\/[^/]+\/[^/]+)\/src\/features\/([^/]+)\/(.+)$/;

function placeOf(path: string) {
  const [, app, feature, file] = featureFile.exec(path.replaceAll("\\", "/")) ?? [];
  return app === undefined || feature === undefined || file === undefined
    ? undefined
    : { app, feature, file };
}

/** The other apps' files are named for what they do, so their features have no domain.ts to go through. */
const throughDomain = new Set(["apps/capshug/server", "apps/tastik/server"]);

const named = (file: string, name: string) => file.split("/").at(-1) === name;

const together = (app: string) =>
  app.endsWith("/client")
    ? "When both need the same key, line or reload, keep it in the client's src/keys.ts or src/refresh.ts."
    : "When a change or a screen needs both, put them together in src/actions, so it is always complete, and call that from the route or the job.";

export function featureImportProblem(from: string, to: string) {
  const user = placeOf(from);
  const used = placeOf(to);
  if (!user || used?.app !== user.app || used.feature === user.feature) return;
  const allowed = featureImports[user.app];
  if (!allowed) return;
  const isStore = named(user.file, "store.ts") || named(user.file, "tables.ts");
  if (isStore && named(used.file, "tables.ts")) return;
  if (!allowed[user.feature]?.includes(used.feature)) {
    return `The ${user.feature} feature doesn't use ${used.feature}. ${together(user.app)} If ${user.feature} really builds on ${used.feature}, add the pair to tooling/lint/feature-imports.ts; a pair never goes both ways.`;
  }
  if (!throughDomain.has(user.app)) return;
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
    if (/(?:\.spec|\.testing|\/testing)\.tsx?$/.test(filename) || !placeOf(filename)) return {};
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
