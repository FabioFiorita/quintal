import { describe, expect, test } from "vitest";
import { nearestPaletteColor, packedRgba, type PaletteHues } from "./colors.ts";

const hues: PaletteHues = {
  red: 25,
  orange: 48,
  amber: 75,
  green: 150,
  teal: 185,
  sky: 232,
  blue: 262,
  violet: 295,
  pink: 350,
};

const near = (packed: number) => nearestPaletteColor(packedRgba(packed), hues);

describe("colours from the old apps", () => {
  test("Apple's own colours, which the old apps' templates used, keep their names", () => {
    expect(near(0xff3b30ff)).toBe("red");
    expect(near(0xff9500ff)).toBe("orange");
    expect(near(0xffcc00ff)).toBe("amber");
    expect(near(0x34c759ff)).toBe("green");
    expect(near(0x00c7beff)).toBe("teal");
    expect(near(0x32ade6ff)).toBe("sky");
    expect(near(0x007affff)).toBe("blue");
    expect(near(0xaf52deff)).toBe("violet");
    expect(near(0xff2d55ff)).toBe("pink");
    expect(near(0xa2845eff)).toBe("amber");
    expect(near(0x8e8e93ff)).toBe("stone");
  });
});
