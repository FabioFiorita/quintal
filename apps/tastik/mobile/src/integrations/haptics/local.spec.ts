import { describe } from "vitest";
import { createLocalHaptics } from "./local.ts";
import { testHaptics } from "./testing.ts";

describe("local haptics", () => {
  testHaptics(() => createLocalHaptics());
});
