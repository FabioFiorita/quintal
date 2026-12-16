import { expect, test } from "vitest";
import { revealOffset } from "./use-reveal-problems.ts";

const longForm = { content: 2000, viewport: 700 };

test("a problem far down a long form comes up with room above it", () => {
  expect(revealOffset(900, longForm)).toBe(780);
});

test("a problem near the top of a long form scrolls to the top", () => {
  expect(revealOffset(50, longForm)).toBe(0);
});

test("a problem in the last screenful stops at the form's end instead of scrolling past it", () => {
  expect(revealOffset(1900, longForm)).toBe(1300);
});

test("a form that fits on the screen doesn't move", () => {
  expect(revealOffset(400, { content: 600, viewport: 700 })).toBeUndefined();
});

test("a translucent header leaves the first field and its label visible", () => {
  expect(revealOffset(50, longForm, 70)).toBe(-70);
  expect(revealOffset(900, longForm, 70)).toBe(710);
});
