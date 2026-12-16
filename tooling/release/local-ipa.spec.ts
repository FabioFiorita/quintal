import { expect, test } from "vitest";
import { checkMetadata, verifyLocalIpa } from "./local-ipa.ts";
import { fileURLToPath } from "node:url";

const config = {
  version: "1.0",
  ios: { appleTeamId: "ABCDEFGHIJ", bundleIdentifier: "example.app" },
  updates: { url: "https://u.expo.dev/example" },
};
const signed = {
  info: {
    CFBundleIdentifier: "example.app",
    CFBundleShortVersionString: "1.0",
    CFBundleVersion: "17",
  },
  expo: {
    EXUpdatesEnabled: true,
    EXUpdatesURL: config.updates.url,
    EXUpdatesRequestHeaders: { "expo-channel-name": "production" },
    EXUpdatesRuntimeVersion: "file:fingerprint",
  },
  runtime: "abc",
};
const check = (metadata: typeof signed) =>
  checkMetadata(metadata, config, "17", "abc", "production");
test("accepts the requested signed release and exact native runtime", () =>
  expect(() => check(signed)).not.toThrow());
test.each([
  { CFBundleIdentifier: "other.app" },
  { CFBundleShortVersionString: "2.0" },
  { CFBundleVersion: "16" },
])("rejects another release %j", (fields) =>
  expect(() => check({ ...signed, info: { ...signed.info, ...fields } })).toThrow("identifier"),
);
test.each([
  { EXUpdatesEnabled: false },
  { EXUpdatesURL: "https://u.expo.dev/other" },
  { EXUpdatesRequestHeaders: { "expo-channel-name": "preview" } },
])("rejects incompatible update settings %j", (fields) =>
  expect(() => check({ ...signed, expo: { ...signed.expo, ...fields } })).toThrow("channel"),
);
test("rejects different native code or a different runtime source", () => {
  expect(() => check({ ...signed, runtime: "other" })).toThrow("runtime");
  expect(() =>
    check({ ...signed, expo: { ...signed.expo, EXUpdatesRuntimeVersion: "abc" } }),
  ).toThrow("runtime");
});
test("refuses a changed file before unpacking it", () =>
  expect(() =>
    verifyLocalIpa(
      { path: fileURLToPath(import.meta.url), sha256: "a".repeat(64), build: "17" },
      config,
      "abc",
      "production",
    ),
  ).toThrow("SHA-256"));
