import { describe, expect, test } from "vitest";
import { offsetToShow } from "./offset-to-show.ts";

const area = { scrolled: 1000, frameHeight: 600, hiddenTop: 0 };

describe("where the list scrolls to show a row", () => {
  test("a row already in view leaves the list where it is", () => {
    expect(offsetToShow({ top: 1100, height: 56 }, area)).toBeUndefined();
    expect(offsetToShow({ top: 1000, height: 56 }, area)).toBeUndefined();
    expect(offsetToShow({ top: 1544, height: 56 }, area)).toBeUndefined();
  });

  test("a row below the frame, even partly, scrolls up until it sits above the add field", () => {
    expect(offsetToShow({ top: 1560, height: 56 }, area)).toBe(1040);
    expect(offsetToShow({ top: 3000, height: 56 }, area)).toBe(2480);
  });

  test("a row above the frame scrolls down until it sits below the top", () => {
    expect(offsetToShow({ top: 400, height: 56 }, area)).toBe(376);
  });

  test("under a see-through header, the row lands below the header, and never past the real top", () => {
    const underGlass = { scrolled: 500, frameHeight: 800, hiddenTop: 116 };
    expect(offsetToShow({ top: 560, height: 56 }, underGlass)).toBe(420);
    expect(offsetToShow({ top: 0, height: 56 }, underGlass)).toBe(-116);
  });
});
