import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { AccessibilityInfo } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { TallyDrawing } from "./tally.tsx";

describe("the tally while the first list is set up", () => {
  const { render } = useScreenRoot();

  test("appears whole at once for people who asked the phone for reduced motion", async () => {
    vi.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    render(<TallyDrawing />);
    await expect.poll(() => document.querySelectorAll("line").length, { timeout: 250 }).toBe(5);
  });
});
