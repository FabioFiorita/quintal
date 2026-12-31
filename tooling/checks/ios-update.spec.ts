import { expect, test } from "vitest";
import { iosReleaseBuild, iosUpdateMessage, iosUpdateProblems } from "./ios-update.ts";

const app = { where: "apps/capshug/mobile/app.config.ts", target: "27.0" };
const widget = {
  where: "apps/capshug/mobile/targets/widget/expo-target.config.json",
  target: "27.0",
};

test("refuses another bundle id and a lower or missing deployment target, with the decision", () => {
  expect(
    iosUpdateProblems("capshug", {
      profile: "production",
      bundleIdentifier: "com.fabiofiorita.capshug",
      deploymentTargets: [
        { ...app, target: "26.4" },
        { ...widget, target: undefined },
      ],
    }),
  ).toEqual([
    "The capshug production build's bundle id is com.fabiofiorita.capshug, expected com.fabiofiorita.meuMedicamento.",
    "apps/capshug/mobile/app.config.ts targets iOS 26.4, but capshug needs iOS 27.0 or later.",
    "apps/capshug/mobile/targets/widget/expo-target.config.json targets iOS unset, but capshug needs iOS 27.0 or later.",
    iosUpdateMessage,
  ]);
});

test("Capshug's release build is an update of the live app", () => {
  const build = iosReleaseBuild("capshug", new URL("../../apps/capshug/mobile/", import.meta.url));
  expect(build).toEqual({
    profile: "production",
    bundleIdentifier: "com.fabiofiorita.meuMedicamento",
    deploymentTargets: [app, widget],
  });
  expect(iosUpdateProblems("capshug", build)).toEqual([]);
});

test("development and production cannot ship under each other's bundle IDs", () => {
  const mobile = new URL("../../apps/capshug/mobile/", import.meta.url);
  const development = iosReleaseBuild("capshug", mobile, "development");
  expect(development.bundleIdentifier).toBe("com.fabiofiorita.capshug.preview");
  expect(iosUpdateProblems("capshug", development)).toEqual([]);
  expect(iosUpdateProblems("capshug", { ...development, profile: "production" })).toContain(
    iosUpdateMessage,
  );
  expect(
    iosUpdateProblems("capshug", {
      ...development,
      bundleIdentifier: "com.fabiofiorita.meuMedicamento",
    }),
  ).toContain(iosUpdateMessage);
});
