import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const mobile = new URL("../", import.meta.url);
const verify = new URL(".verify/", mobile);
mkdirSync(verify, { recursive: true });
const output = mkdtempSync(fileURLToPath(new URL("release-", verify)));

try {
  execFileSync(
    "pnpm",
    [
      "exec",
      "expo",
      "export",
      "--platform",
      "android",
      "--source-maps",
      "--max-workers",
      "2",
      "--output-dir",
      output,
    ],
    {
      cwd: mobile,
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_ENV: "production",
        APP_VARIANT: "preview",
        EXPO_NO_DOTENV: "1",
        EXPO_NO_TELEMETRY: "1",
        EXPO_OFFLINE: "1",
        EXPO_PUBLIC_POSTHOG_KEY: "phc_bundle_contract_test",
        EXPO_PUBLIC_TASTIK_SERVER: "https://tastik.invalid",
        EXPO_PUBLIC_REVENUECAT_KEY: "test_bundle_contract",
      },
    },
  );
  const sources = globSync("**/*.hbc.map", { cwd: output }).flatMap((map) => {
    const { sources } = JSON.parse(readFileSync(join(output, map), "utf8")) as {
      sources: string[];
    };
    return sources.map((source) => source.replaceAll("\\", "/"));
  });
  for (const name of [
    "mobile/src/integrations/analytics/posthog.ts",
    "mobile/src/integrations/error-reporting/posthog.ts",
    "node_modules/posthog-react-native/dist/posthog-rn.js",
    "mobile/src/integrations/purchases/revenuecat.ts",
    "mobile/src/integrations/haptics/expo.ts",
    "client/src/features/lists/adapters/http.ts",
    "client/src/features/account/adapters/http.ts",
  ]) {
    if (!sources.some((source) => source.endsWith(name))) {
      throw new Error(`The Android release bundle is missing ${name}.`);
    }
  }
  for (const name of [
    "mobile/src/development.ts",
    "mobile/src/integrations/analytics/local.ts",
    "mobile/src/integrations/error-reporting/local.ts",
    "mobile/src/integrations/purchases/local.ts",
    "mobile/src/integrations/haptics/local.ts",
    "client/src/features/lists/adapters/local.ts",
    "client/src/features/account/adapters/local.ts",
  ]) {
    if (sources.some((source) => source.endsWith(name))) {
      throw new Error(`The Android release bundle includes development code from ${name}.`);
    }
  }
  console.log(
    "Verified the Android release bundle includes PostHog, RevenueCat and the server client and excludes the local adapters.",
  );
} finally {
  rmSync(output, { recursive: true, force: true });
}
