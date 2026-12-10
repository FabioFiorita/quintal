import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appleAppIds } from "../release/apple-app-ids.ts";
import { readEasJson, type PhoneApp } from "../release/eas-profile.ts";
import { introspectExpoConfig } from "./ios-permission-reasons.ts";

export const iosUpdateMessage =
  "Each phone app ships as an update of the app already on the App Store (Capshug's checklist PLT-1), so people keep their listing, ratings and data. That holds only while the release build keeps the live App ID's bundle id, which tooling/release/apple-app-ids.ts records, and the lowest iOS the owner decided for it, which minimumIos in tooling/checks/ios-update.ts records: Capshug needs iOS 27, and people still on iOS 26 keep the old app's last version, which the App Store offers them. Put the bundle id and ios.deploymentTarget in app.config.ts (and deploymentTarget in each targets/*/expo-target.config.json) back to those values. Changing either is the owner's decision; record it in both places in the same change.";

export const minimumIos: Partial<Record<PhoneApp, string>> = { capshug: "27.0" };

export interface IosBuild {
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
  const live = appleAppIds[app].bundleIdentifier;
  const minimum = minimumIos[app];
  const problems = [
    ...(build.bundleIdentifier === live
      ? []
      : [
          `The ${app} release build's bundle id is ${build.bundleIdentifier ?? "unset"}, but the live app's is ${live}.`,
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

export function iosReleaseBuild(app: PhoneApp, mobile: URL, profile = "production"): IosBuild {
  const env = readEasJson(mobile).build[profile]?.env ?? {};
  const { ios } = introspectExpoConfig(mobile, { ...env, EXPO_NO_DOTENV: "1" });
  const root = fileURLToPath(mobile);
  const targets = globSync("targets/*/expo-target.config.json", { cwd: root }).map((file) => {
    const { deploymentTarget } = JSON.parse(readFileSync(join(root, file), "utf8")) as {
      deploymentTarget?: string;
    };
    return { where: `apps/${app}/mobile/${file}`, target: deploymentTarget };
  });
  return {
    bundleIdentifier: ios?.bundleIdentifier,
    deploymentTargets: [
      { where: `apps/${app}/mobile/app.config.ts`, target: ios?.deploymentTarget },
      ...targets,
    ],
  };
}
