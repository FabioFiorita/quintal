import { expect, test } from "vitest";
import { offsetAfterKeyboard } from "./offset-after-keyboard.ts";

const homeIndicator = 34;
const longForm = { content: 1600, viewport: 852 };
const longFormEnd = longForm.content - longForm.viewport + homeIndicator;

test("a form left past its end when the keyboard closes goes back to where it was before the keyboard", () => {
  const place = { ...longForm, offset: longFormEnd + 120 };
  expect(offsetAfterKeyboard(place, longFormEnd, homeIndicator)).toBe(longFormEnd);
});

test("a form that fits on the screen and never moved stays under the header", () => {
  const place = { content: 400, viewport: 852, offset: -116 };
  expect(offsetAfterKeyboard(place, -116, homeIndicator)).toBeUndefined();
});

test("a form that stops short of its end when the keyboard closes stays where it is", () => {
  const place = { ...longForm, offset: longFormEnd - 45 };
  expect(offsetAfterKeyboard(place, 300, homeIndicator)).toBeUndefined();
});

test("a form resting at its end above the home indicator stays there", () => {
  const place = { ...longForm, offset: longFormEnd };
  expect(offsetAfterKeyboard(place, 500, homeIndicator)).toBeUndefined();
});

test("a form scrolled past its end while the keyboard was open comes back to its end, not to where it was", () => {
  const place = { ...longForm, offset: longFormEnd + 200 };
  expect(offsetAfterKeyboard(place, 300, homeIndicator)).toBe(longFormEnd);
});

test("without a place from before the keyboard, a long form past its end comes back to its end", () => {
  const place = { ...longForm, offset: longFormEnd + 120 };
  expect(offsetAfterKeyboard(place, undefined, homeIndicator)).toBe(longFormEnd);
});

test("without a place from before the keyboard, a form that fits on the screen is left alone", () => {
  const place = { content: 400, viewport: 852, offset: 80 };
  expect(offsetAfterKeyboard(place, undefined, homeIndicator)).toBeUndefined();
});
