import { expect, test } from "vitest";
import { availableEmulatorPort } from "../../.agents/skills/verify-hello-mobile/cli.ts";

test("an owned tablet can use the next slot while a phone is running", () => {
  expect(availableEmulatorPort(["emulator-5554"])).toBe(5556);
});
