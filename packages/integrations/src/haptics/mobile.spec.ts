import { beforeEach, describe, vi } from "vitest";
import { createExpoHaptics } from "./mobile.ts";
import { testHaptics } from "./testing.ts";

const taps = vi.hoisted(() => [] as unknown[]);

vi.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
  impactAsync: async (style: unknown) => {
    taps.push(style);
  },
  selectionAsync: async () => {
    taps.push("selection");
  },
  notificationAsync: async (type: unknown) => {
    taps.push(type);
  },
}));

describe("expo haptics", () => {
  beforeEach(() => {
    taps.length = 0;
  });
  testHaptics(() => ({ haptics: createExpoHaptics(), read: () => [...taps] }));
});
