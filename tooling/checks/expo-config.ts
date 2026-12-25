import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export type InfoPlist = Record<string, unknown>;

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
