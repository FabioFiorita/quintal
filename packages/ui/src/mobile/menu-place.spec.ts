import { describe, expect, test } from "vitest";
import { menuPlace } from "./menu-place.ts";

const sideways = { width: 1210, height: 834 };

describe("where a menu opens", () => {
  test("is above a row near the bottom, so it stays on the screen", () => {
    expect(menuPlace({ x: 400, y: 800 }, sideways)).toEqual({
      side: { left: 372 },
      level: { bottom: 60 },
      maxHeight: 758,
    });
  });
});
