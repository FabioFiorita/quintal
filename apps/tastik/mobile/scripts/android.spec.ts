import { expect, test } from "vitest";
import { metroEnvironment } from "./android.ts";

test("Metro for verification reloads edits, even when the shell says it runs in CI", () => {
  expect(metroEnvironment({ CI: "true", PATH: "/usr/bin" })).toEqual({
    PATH: "/usr/bin",
    EXPO_NO_TELEMETRY: "1",
    EXPO_OFFLINE: "1",
  });
});
