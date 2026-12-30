import { expect, test } from "vitest";
import { phoneAction } from "./phone-plan.ts";

const builds = [
  { tag: "ios/tastik/5.0.1-25", version: "5.0.1", build: 25, update: 0, fingerprint: "new" },
  { tag: "ios/tastik/5.0.0-24", version: "5.0.0", build: 24, update: 0, fingerprint: "store" },
];

test("updates over the air when a build people have holds the same native code", () => {
  expect(phoneAction("auto", "new", builds)).toBe("update");
  expect(phoneAction("auto", "store", builds)).toBe("update");
});

test("builds when the native code changed, or when a rejection needs a new build", () => {
  expect(phoneAction("auto", "changed", builds)).toBe("build");
  expect(phoneAction("build", "store", builds)).toBe("build");
});
