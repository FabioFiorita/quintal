import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

type InfoPlist = Record<string, unknown>;

export type IntrospectedConfig = {
  ios?: {
    infoPlist?: InfoPlist;
    entitlements?: Record<string, unknown>;
    bundleIdentifier?: string;
    deploymentTarget?: string;
  };
  locales?: Record<string, unknown>;
};

export function introspectExpoConfig(
  projectRoot: URL,
  env: Readonly<Record<string, string | undefined>> = {},
): IntrospectedConfig {
  const cli = createRequire(new URL("package.json", projectRoot)).resolve("expo/bin/cli");
  const output = execFileSync(process.execPath, [cli, "config", "--type", "introspect", "--json"], {
    cwd: fileURLToPath(projectRoot),
    encoding: "utf8",
    env: { ...process.env, EXPO_NO_TELEMETRY: "1", ...env },
  });
  return JSON.parse(output) as IntrospectedConfig;
}

export function permissionReasons(infoPlist: InfoPlist = {}): Record<string, string> {
  return Object.fromEntries(
    Object.entries(infoPlist).filter(
      (entry): entry is [string, string] =>
        /^NS\w+UsageDescription$/.test(entry[0]) && typeof entry[1] === "string",
    ),
  );
}

export function untranslatedPermissionReasons(
  config: IntrospectedConfig,
  locale: string,
): string[] {
  const english = permissionReasons(config.ios?.infoPlist);
  const entry = config.locales?.[locale];
  if (typeof entry !== "object" || entry === null) {
    return [
      `locales["${locale}"] must be an object in app.config.ts. Expo only warns when a locale file is missing or doesn't parse, and the build then ships English permission prompts.`,
    ];
  }
  const translated = permissionReasons((entry as { ios?: InfoPlist }).ios);
  const problems: string[] = [];
  for (const [key, reason] of Object.entries(english)) {
    const translation = translated[key]?.trim();
    if (!translation) problems.push(`${key} has no ${locale} reason, so iOS asks in English.`);
    else if (translation === reason.trim()) {
      problems.push(`${key}'s ${locale} reason is the English one.`);
    }
  }
  for (const key of Object.keys(translated)) {
    if (!(key in english)) {
      problems.push(`${key} has a ${locale} reason but the app never asks for it. Delete it.`);
    }
  }
  return problems;
}
