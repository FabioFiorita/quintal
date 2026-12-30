import { expect, test } from "vitest";
import { builderFor } from "./builder.ts";

const usage = (used: number) => ({ builds: { ios: { plan: { used, limit: 15 } } } });

test("builds on Expo while the month has builds left, then on GitHub", () => {
  expect(builderFor(usage(14))).toBe("expo");
  expect(builderFor(usage(15))).toBe("github");
});
