import { readFileSync } from "node:fs";

export const phoneApps = ["tastik", "capshug"] as const;
export type PhoneApp = (typeof phoneApps)[number];

export interface EasProfile {
  readonly channel?: string;
  readonly env?: Readonly<Record<string, string>>;
}

export interface EasJson {
  readonly build: Readonly<Record<string, EasProfile>>;
}

export function readEasJson(mobile: URL): EasJson {
  return JSON.parse(readFileSync(new URL("eas.json", mobile), "utf8")) as EasJson;
}

export function integrationsVariable(app: string) {
  return `EXPO_PUBLIC_${app.toUpperCase()}_INTEGRATIONS`;
}

export function requiredVariables(app: string) {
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
