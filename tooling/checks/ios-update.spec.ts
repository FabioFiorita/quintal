import { expect, test } from "vitest";
import { iosReleaseBuild, iosUpdateMessage, iosUpdateProblems } from "./ios-update.ts";

const app = { where: "apps/capshug/mobile/app.config.ts", target: "27.0" };
const widget = {
  where: "apps/capshug/mobile/targets/widget/expo-target.config.json",
  target: "27.0",
};

test("passes the live bundle id on iOS 27 or later", () => {
  expect(
    iosUpdateProblems("capshug", {
      bundleIdentifier: "com.fabiofiorita.meuMedicamento",
      deploymentTargets: [app, { ...widget, target: "27.2" }],
    }),
  ).toEqual([]);
});

test("refuses another bundle id and a lower or missing deployment target, with the decision", () => {
  expect(
    iosUpdateProblems("capshug", {
      bundleIdentifier: "com.fabiofiorita.capshug",
      deploymentTargets: [
        { ...app, target: "26.4" },
        { ...widget, target: undefined },
      ],
    }),
  ).toEqual([
    "The capshug release build's bundle id is com.fabiofiorita.capshug, but the live app's is com.fabiofiorita.meuMedicamento.",
    "apps/capshug/mobile/app.config.ts targets iOS 26.4, but capshug needs iOS 27.0 or later.",
    "apps/capshug/mobile/targets/widget/expo-target.config.json targets iOS unset, but capshug needs iOS 27.0 or later.",
    iosUpdateMessage,
  ]);
});

test("Capshug's release build is an update of the live app", () => {
  const build = iosReleaseBuild("capshug", new URL("../../apps/capshug/mobile/", import.meta.url));
  expect(build).toEqual({
    bundleIdentifier: "com.fabiofiorita.meuMedicamento",
    deploymentTargets: [app, widget],
  });
  expect(iosUpdateProblems("capshug", build)).toEqual([]);
});
