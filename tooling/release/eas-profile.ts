import { readFileSync } from "node:fs";
import { products } from "./products.ts";

export { phoneApps, type PhoneApp } from "./products.ts";

export interface EasProfile {
  readonly node?: string;
  readonly channel?: string;
  readonly env?: Readonly<Record<string, string>>;
}

export interface EasJson {
  readonly build: Readonly<Record<string, EasProfile>>;
}

export function readEasJson(mobile: URL): EasJson {
  return JSON.parse(readFileSync(new URL("eas.json", mobile), "utf8")) as EasJson;
}

function integrationsVariable(app: string) {
  return `EXPO_PUBLIC_${app.toUpperCase()}_INTEGRATIONS`;
}

/** Porcelain sells nothing and has no analytics, and its phone app talks to the owner's computer. */
export const reportsAndSells = (app: string) => products.some((product) => product === app);

function requiredVariables(app: string) {
  if (!reportsAndSells(app)) return [];
  return [
    integrationsVariable(app),
    `EXPO_PUBLIC_${app.toUpperCase()}_SERVER`,
    "EXPO_PUBLIC_REVENUECAT_KEY",
  ];
}

const previewMessage =
  "Preview builds and updates run against the development server with the local analytics and error reports, so PostHog never receives test data.";

export function previewEnvProblems(
  app: string,
  env: Readonly<Record<string, string | undefined>>,
): string[] {
  const problems = requiredVariables(app)
    .filter((name) => !env[name])
    .map((name) => `The preview profile in apps/${app}/mobile/eas.json doesn't set ${name}.`);
  const integrations = env[integrationsVariable(app)];
  if (integrations && integrations !== "development")
    problems.push(
      `The preview profile sets ${integrationsVariable(app)}=${integrations}; set it to development. ${previewMessage}`,
    );
  if (env.EXPO_PUBLIC_POSTHOG_KEY !== undefined)
    problems.push(
      `The preview profile carries EXPO_PUBLIC_POSTHOG_KEY. Remove it from apps/${app}/mobile/eas.json and from the shell that runs the update. ${previewMessage}`,
    );
  return problems;
}

const productionMessage =
  "Production builds and updates reach people's phones, so they send analytics and errors to PostHog and sell through the App Store and Google Play with RevenueCat's public app key, never its Test Store.";

export function productionEnvProblems(
  app: string,
  env: Readonly<Record<string, string | undefined>>,
): string[] {
  const problems = [
    ...requiredVariables(app),
    ...(reportsAndSells(app) ? ["EXPO_PUBLIC_POSTHOG_KEY"] : []),
  ]
    .filter((name) => !env[name])
    .map((name) => `The production profile in apps/${app}/mobile/eas.json doesn't set ${name}.`);
  const integrations = env[integrationsVariable(app)];
  if (integrations && integrations !== "posthog")
    problems.push(
      `The production profile sets ${integrationsVariable(app)}=${integrations}; set it to posthog. ${productionMessage}`,
    );
  if (env.EXPO_PUBLIC_REVENUECAT_KEY?.startsWith("test_"))
    problems.push(
      `The production profile sets EXPO_PUBLIC_REVENUECAT_KEY to a Test Store key; use the app's public key from RevenueCat (appl_ or goog_). ${productionMessage}`,
    );
  if (env.EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE !== undefined)
    problems.push(
      `The production profile carries EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE. Remove it from apps/${app}/mobile/eas.json and from the shell that runs the update. ${productionMessage}`,
    );
  return problems;
}
