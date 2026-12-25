import { expect, test } from "vitest";
import { revealOffset } from "./use-reveal-problems.ts";

const longForm = { content: 2000, viewport: 700 };

test("a problem far down a long form comes up with room above it", () => {
  expect(revealOffset(900, longForm)).toBe(780);
});

test("a form that fits on the screen doesn't move", () => {
  expect(revealOffset(400, { content: 600, viewport: 700 })).toBeUndefined();
});

test("a lower problem can scroll above the keyboard even when the form fits without it", () => {
  expect(revealOffset(550, { content: 600, viewport: 700 }, 300)).toBe(200);
});
