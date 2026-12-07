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
  test("reads the packed colour as RRGGBBAA, so red is the top byte", () => {
    expect(packedRgba(0xff3b30ff)).toEqual({ r: 255, g: 59, b: 48 });
    expect(packedRgba(0x5856d6ff)).toEqual({ r: 88, g: 86, b: 214 });
  });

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

  test("Apple's indigo comes in as blue, the way people saw it", () => {
    expect(near(0x5856d6ff)).toBe("blue");
    expect(near(0x6155f5ff)).toBe("blue");
  });

  test("any other colour goes to the nearest hue, and greys to stone", () => {
    expect(near(0x1e8c3aff)).toBe("green");
    expect(near(0x9b1b30ff)).toBe("red");
    expect(near(0x0ea5e9ff)).toBe("sky");
    expect(near(0x2b6cb0ff)).toBe("blue");
    expect(near(0x444444ff)).toBe("stone");
    expect(near(0xffffffff)).toBe("stone");
  });
});
