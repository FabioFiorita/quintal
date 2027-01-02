import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "vitest";

interface Fingerprint {
  readonly fingerprintSources: readonly { readonly id?: string; readonly contents?: string }[];
}

async function countedSettings(platform: "ios" | "android") {
  const { stdout } = await promisify(execFile)(
    "pnpm",
    ["exec", "expo-updates", "runtimeversion:resolve", "--platform", platform, "--debug"],
    { cwd: import.meta.dirname, maxBuffer: 16 * 1024 * 1024 },
  );
  const { fingerprintSources } = JSON.parse(stdout) as Fingerprint;
  return fingerprintSources.find(({ id }) => id === "expoConfig")?.contents;
}

test("an Android setting changes only Android's fingerprint, so iPhones keep getting updates", async () => {
  const [ios, android] = await Promise.all([countedSettings("ios"), countedSettings("android")]);
  const androidOnly = /intentFilters|playStoreUrl|notification-icon|defaultChannel/g;
  expect(new Set(android?.match(androidOnly)).size).toBe(4);
  expect(ios).toContain('"expo-notifications"');
  expect(ios).not.toMatch(androidOnly);
});
