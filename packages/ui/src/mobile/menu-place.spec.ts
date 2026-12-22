import { describe, expect, test } from "vitest";
import { menuPlace } from "./menu-place.ts";

const sideways = { width: 1210, height: 834 };

describe("where a menu opens", () => {
  test("is under a button at the top right, lined up with it", () => {
    expect(menuPlace({ x: 1150, y: 50 }, sideways)).toEqual({
      side: { right: 32 },
      level: { top: 76 },
      maxHeight: 742,
    });
  });

  test("is above a row near the bottom, so it stays on the screen", () => {
    expect(menuPlace({ x: 400, y: 800 }, sideways)).toEqual({
      side: { left: 372 },
      level: { bottom: 60 },
      maxHeight: 758,
    });
  });

  test("stays off the edges when the touch is right beside one", () => {
    expect(menuPlace({ x: 4, y: 50 }, sideways).side).toEqual({ left: 16 });
    expect(menuPlace({ x: 1208, y: 50 }, sideways).side).toEqual({ right: 16 });
  });
});
