import { describe, expect, test } from "vitest";
import { offsetToShow } from "./offset-to-show.ts";

describe("where the list scrolls to show a row", () => {
  test("under a see-through header, the row lands below the header, and never past the real top", () => {
    const underGlass = { scrolled: 500, frameHeight: 800, hiddenTop: 116 };
    expect(offsetToShow({ top: 560, height: 56 }, underGlass)).toBe(420);
    expect(offsetToShow({ top: 0, height: 56 }, underGlass)).toBe(-116);
  });
});
