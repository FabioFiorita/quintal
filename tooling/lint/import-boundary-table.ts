interface Boundary {
  files: string;
  unless?: { files: string; modules?: RegExp };
  mode: "deny" | "allow-only" | "types-only";
  modules: RegExp;
  names?: readonly string[];
  message: string;
}

const source = "*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}";
const server = "apps/*/server";
const client = "apps/*/client";
const frontend = "apps/*/{web,mobile}";
const hono = /(?:^|\/)hono(?:\/|$)|^@hono\/zod-openapi(?:\/|$)/i;

export const importBoundaries: readonly Boundary[] = [
  {
    files: `${frontend}/**/${source}`,
    unless: { files: `${frontend}/src/integrations/analytics/**` },
    mode: "deny",
    modules: /^@[^/]+\/analytics\/adapter$/,
    message: "Only src/integrations/analytics may use the analytics adapter entry.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/web/src/integrations/analytics/posthog.ts" },
    mode: "deny",
    modules: /^posthog-js(?:\/|$)/,
    message: "Only src/integrations/analytics/posthog.ts may import the PostHog SDK.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/mobile/src/integrations/analytics/posthog.ts" },
    mode: "deny",
    modules: /^posthog-react-native(?:\/|$)/,
    message:
      "Only mobile src/integrations/analytics/posthog.ts may import the PostHog React Native SDK.",
  },
  {
    files: "**/*",
    unless: { files: "apps/*/i18n/**" },
    mode: "deny",
    modules: /^(?:i18next|react-i18next)(?:\/|$)/,
    message: "Only the product's i18n package imports i18next or react-i18next.",
  },
  {
    files: `${server}/**/{domain,*.pure}.ts`,
    mode: "allow-only",
    modules: /^\.\.?\/(?:.*\/)?(?:domain|[^/]*\.pure)\.ts$/,
    message:
      "domain.ts and .pure.ts helpers may import only other domain.ts files and .pure.ts helpers. Use routes.ts for contracts, store.ts for storage and worker.ts for Worker bindings.",
  },
  {
    files: `${server}/**/${source}`,
    unless: { files: `${server}/**/{tables,store}.ts` },
    mode: "deny",
    modules: /(?:^|\/)drizzle-orm(?:\/|$)/i,
    message: "Only tables.ts and store.ts import Drizzle ORM.",
  },
  {
    files: `${server}/**/${source}`,
    unless: { files: `${server}/**/{routes,app,worker}.ts` },
    mode: "deny",
    modules: hono,
    message: "Only routes.ts, app.ts and worker.ts import Hono.",
  },
  {
    files: `${client}/**/${source}`,
    unless: { files: `${client}/**/*.spec.{ts,tsx}`, modules: /^@[^/]+\/server\/testing$/i },
    mode: "types-only",
    modules: /^@[^/]+\/server(?:\/|$)/i,
    message:
      "Client code may import only types from the server package. Use the product's contracts for values. The server/testing entry is for specs.",
  },
  {
    files: `${frontend}/**/${source}`,
    mode: "deny",
    modules: /(?:^|\/)hono(?:\/|$)|^@hono\//i,
    message: "Import the product's @<product>/client package for API calls.",
  },
  {
    files: "**/*",
    unless: { files: `${client}/**` },
    mode: "deny",
    modules: /^hono\/client(?:\/|$)/i,
    message:
      "Only apps/*/client may import hono/client. Use the product's @<product>/client package.",
  },
  {
    files: `${frontend}/src/ui/**/${source}`,
    mode: "deny",
    modules:
      /^(?:@[^/]+\/(?:contracts|client)(?:\/|$)|(?:@\/|src\/|\.\.?\/(?:[^/]+\/)*)features(?:\/|$))/,
    message: "Keep src/ui generic. Compose with contracts and clients in src/features.",
  },
  {
    files: `apps/*/web/**/${source}`,
    unless: { files: "apps/*/web/src/ui/**" },
    mode: "deny",
    modules: /^(?:@ui-sdk\/react|cn|class-variance-authority|lucide-react)(?:\/|$)/,
    message: "Import the web app's components from src/ui. Only src/ui may import UI vendors.",
  },
  {
    files: `apps/*/mobile/**/${source}`,
    unless: { files: "apps/*/mobile/src/ui/**" },
    mode: "deny",
    modules:
      /^(?:@expo\/ui|nativewind|uniwind|cn|class-variance-authority|tailwind-merge|clsx)(?:\/|$)/,
    message: "Import the mobile app's components from src/ui. Only src/ui may import UI vendors.",
  },
  {
    files: `apps/*/mobile/**/${source}`,
    unless: { files: "apps/*/mobile/src/ui/**" },
    mode: "deny",
    modules: /^react-native$/,
    names: ["StyleSheet"],
    message: "Keep native styles in the mobile app's src/ui.",
  },
  {
    files: `${frontend}/**/${source}`,
    unless: { files: `${frontend}/src/ui/hooks/**` },
    mode: "deny",
    modules: /^react$/,
    names: ["useEffect", "useLayoutEffect"],
    message:
      "Derive during render, use TanStack Query for server data, put user actions in an event handler, or use useSyncExternalStore for outside state. Put necessary effects in src/ui/hooks.",
  },
  {
    files: `${frontend}/**/${source}`,
    unless: { files: `${frontend}/src/ui/hooks/**` },
    mode: "deny",
    modules: /^react$/,
    names: ["useMemo", "useCallback"],
    message:
      "Derive during render. The React Compiler memoizes values and callbacks. Only src/ui/hooks is exempt.",
  },
];

export const memberBoundaries = [
  {
    files: `apps/*/web/**/${source}`,
    unless: "apps/*/web/src/integrations/platform/**",
    name: "helloPlatform",
    message:
      "Only src/integrations/platform may access the desktop bridge. Use the platform interface.",
  },
] as const;
