import { beforeEach, describe, vi } from "vitest";
import { createExpoHaptics } from "./expo.ts";
import { testHaptics } from "./testing.ts";

const taps = vi.hoisted(() => [] as unknown[]);

vi.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  impactAsync: async (style: unknown) => {
    taps.push(style);
  },
}));

describe("expo haptics", () => {
  beforeEach(() => {
    taps.length = 0;
  });
  testHaptics(() => ({ haptics: createExpoHaptics(), read: () => [...taps] }));
});
