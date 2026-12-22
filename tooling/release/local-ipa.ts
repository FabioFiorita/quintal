import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export interface LocalIpa {
  path: string;
  build: string;
  sha256: string;
}

interface Config {
  version: string;
  ios: { appleTeamId: string; bundleIdentifier: string };
  updates: { url: string };
}

interface SignedMetadata {
  info: { CFBundleIdentifier: string; CFBundleShortVersionString: string; CFBundleVersion: string };
  expo: {
    EXUpdatesEnabled: boolean;
    EXUpdatesURL: string;
    EXUpdatesRequestHeaders?: Record<string, string>;
    EXUpdatesRuntimeVersion: string;
  };
  runtime: string;
}

export function checkMetadata(
  { info, expo, runtime }: SignedMetadata,
  config: Config,
  build: string,
  local: string,
  channel: string,
) {
  if (
    !config.ios.bundleIdentifier ||
    info.CFBundleIdentifier !== config.ios.bundleIdentifier ||
    !config.version ||
    info.CFBundleShortVersionString !== config.version ||
    info.CFBundleVersion !== build
  )
    throw new Error(
      "The signed app identifier, version or build number differs from the requested release.",
    );
  if (
    expo.EXUpdatesEnabled !== true ||
    !config.updates.url ||
    expo.EXUpdatesURL !== config.updates.url ||
    expo.EXUpdatesRequestHeaders?.["expo-channel-name"] !== channel
  )
    throw new Error("The signed app must enable updates on the same project URL and channel.");
  if (expo.EXUpdatesRuntimeVersion !== "file:fingerprint" || !local || runtime !== local)
    throw new Error(`Signed runtime ${runtime} does not match the local fingerprint ${local}.`);
}

export function verifyLocalIpa(ipa: LocalIpa, config: Config, local: string, channel: string) {
  const team = config.ios.appleTeamId;
  if (!/^[A-Z0-9]{10}$/.test(team)) throw new Error("Missing Apple team in Expo config.");
  const path = resolve(ipa.path);
  if (createHash("sha256").update(readFileSync(path)).digest("hex") !== ipa.sha256)
    throw new Error("The IPA differs from the uploaded SHA-256.");
  const dir = mkdtempSync(join(tmpdir(), "ota-"));
  try {
    execFileSync("/usr/bin/ditto", ["-x", "-k", path, dir]);
    const payload = join(dir, "Payload");
    const apps = readdirSync(payload, { withFileTypes: true }).filter(
      (entry) => entry.isDirectory() && entry.name.endsWith(".app"),
    );
    const [bundle] = apps;
    if (!bundle || apps.length !== 1) throw new Error("Expected one app in the IPA.");
    const app = join(payload, bundle.name);
    // Apple's iPhone Distribution certificate extension, pinned to the project's team.
    const requirement = `anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.4] exists and certificate leaf[subject.OU] = "${team}"`;
    execFileSync("/usr/bin/codesign", ["--verify", "--strict", "-R=" + requirement, app]);
    const plist = (name: string) =>
      JSON.parse(
        execFileSync("/usr/bin/plutil", ["-convert", "json", "-o", "-", join(app, name)], {
          encoding: "utf8",
        }),
      );
    const runtime = readFileSync(join(app, "EXUpdates.bundle/fingerprint"), "utf8").trim();
    checkMetadata(
      { info: plist("Info.plist"), expo: plist("Expo.plist"), runtime },
      config,
      ipa.build,
      local,
      channel,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
