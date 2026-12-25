import { expect, test } from "vitest";
import { offsetAfterKeyboard } from "./offset-after-keyboard.ts";

const homeIndicator = 34;
const longForm = { content: 1600, viewport: 852 };
const longFormEnd = longForm.content - longForm.viewport + homeIndicator;

test("a form that stops short of its end when the keyboard closes stays where it is", () => {
  const place = { ...longForm, offset: longFormEnd - 45 };
  expect(offsetAfterKeyboard(place, 300, homeIndicator)).toBeUndefined();
});

test("a form scrolled past its end while the keyboard was open comes back to its end, not to where it was", () => {
  const place = { ...longForm, offset: longFormEnd + 200 };
  expect(offsetAfterKeyboard(place, 300, homeIndicator)).toBe(longFormEnd);
});
