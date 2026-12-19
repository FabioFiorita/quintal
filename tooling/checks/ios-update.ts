import { execFileSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appleAppIdFor } from "../release/apple-app-ids.ts";
import { readEasJson, type PhoneApp } from "../release/eas-profile.ts";

export const iosUpdateMessage =
  "Each phone app ships as an update of the app already on the App Store (Capshug's checklist PLT-1), so people keep their listing, ratings and data. That holds only while the release build keeps the live App ID's bundle id, which tooling/release/apple-app-ids.ts records, and the lowest iOS the owner decided for it, which minimumIos in tooling/checks/ios-update.ts records: Capshug needs iOS 27, and people still on iOS 26 keep the old app's last version, which the App Store offers them; Tastik needs iOS 26.1, the version the owner chose for both apps. Put the bundle id and ios.deploymentTarget in app.config.ts (and deploymentTarget in each targets/*/expo-target.config.json) back to those values. Changing either is the owner's decision; record it in both places in the same change.";

export const minimumIos: Partial<Record<PhoneApp, string>> = {
  capshug: "27.0",
  tastik: "26.1",
};

export interface IosBuild {
  readonly profile?: string;
  readonly bundleIdentifier: string | undefined;
  readonly deploymentTargets: readonly {
    readonly where: string;
    readonly target: string | undefined;
  }[];
}

function lower(version: string, than: string) {
  const parts = (text: string) => text.split(".").map(Number);
  const [left, right] = [parts(version), parts(than)];
  for (let at = 0; at < Math.max(left.length, right.length); at += 1) {
    const difference = (left[at] ?? 0) - (right[at] ?? 0);
    if (difference !== 0) return difference < 0;
  }
  return false;
}

export function iosUpdateProblems(app: PhoneApp, build: IosBuild) {
  const profile = build.profile ?? "production";
  const expected = appleAppIdFor(app, profile).bundleIdentifier;
  const minimum = minimumIos[app];
  const problems = [
    ...(build.bundleIdentifier === expected
      ? []
      : [
          `The ${app} ${profile} build's bundle id is ${build.bundleIdentifier ?? "unset"}, expected ${expected}.`,
        ]),
    ...(minimum === undefined
      ? []
      : build.deploymentTargets.flatMap(({ where, target }) =>
          target !== undefined && !lower(target, minimum)
            ? []
            : [
                `${where} targets iOS ${target ?? "unset"}, but ${app} needs iOS ${minimum} or later.`,
              ],
        )),
  ];
  return problems.length ? [...problems, iosUpdateMessage] : [];
}

// Both values are written in app.config.ts and no config plugin changes them, so the check
// evaluates that file under the profile's variables instead of starting Expo's CLI, which loads
// every plugin and took over 5 s on a busy CI runner.
function iosConfig(mobile: URL, env: Readonly<Record<string, string>>) {
  const config = new URL("app.config.ts", mobile).href;
  const output = execFileSync(
    process.execPath,
    [
      "--no-warnings",
      "--input-type=module",
      "--eval",
      `const { default: config } = await import(${JSON.stringify(config)});
process.stdout.write(JSON.stringify(config.ios ?? {}));`,
    ],
    { encoding: "utf8", env: { ...process.env, ...env } },
  );
  return JSON.parse(output) as { bundleIdentifier?: string; deploymentTarget?: string };
}

export function iosReleaseBuild(app: PhoneApp, mobile: URL, profile = "production"): IosBuild {
  const ios = iosConfig(mobile, readEasJson(mobile).build[profile]?.env ?? {});
  const root = fileURLToPath(mobile);
  const targets = globSync("targets/*/expo-target.config.json", { cwd: root }).map((file) => {
    const { deploymentTarget } = JSON.parse(readFileSync(join(root, file), "utf8")) as {
      deploymentTarget?: string;
    };
    return { where: `apps/${app}/mobile/${file}`, target: deploymentTarget };
  });
  return {
    profile,
    bundleIdentifier: ios.bundleIdentifier,
    deploymentTargets: [
      { where: `apps/${app}/mobile/app.config.ts`, target: ios.deploymentTarget },
      ...targets,
    ],
  };
}
