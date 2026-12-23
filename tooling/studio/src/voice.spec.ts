import { expect, it } from "vitest";
import { cutLines, pronounced } from "./voice.ts";

function spokenAt(places: readonly { said: string; start: number; end: number }[]) {
  const starts: number[] = [];
  const ends: number[] = [];
  places.forEach(({ said, start, end }, index) => {
    if (index > 0) {
      starts.push(start, start);
      ends.push(start, start);
    }
    const step = (end - start) / said.length;
    for (let at = 0; at < said.length; at += 1) {
      starts.push(start + at * step);
      ends.push(start + (at + 1) * step);
    }
  });
  return { character_start_times_seconds: starts, character_end_times_seconds: ends };
}

const lines = ["Conhece o Tastik?", "Tastik é uma lista."];
const alignment = spokenAt([
  { said: pronounced("Conhece o Tastik?"), start: 0, end: 1.5 },
  { said: pronounced("Tastik é uma lista."), start: 1.9, end: 3 },
]);

it("cuts between sentences in the pause that was heard, even when the reported time is late", () => {
  const cut = cutLines(lines, alignment, [
    { start: 0.6, end: 0.7 },
    { start: 1.5, end: 1.6 },
  ]);

  expect(cut).toEqual([
    { line: "Conhece o Tastik?", start: 0, end: expect.closeTo(1.55) },
    { line: "Tastik é uma lista.", start: expect.closeTo(1.55), end: expect.closeTo(3.3) },
  ]);
});

it("cuts at the reported times when no pause is near", () => {
  const [first, second] = cutLines(lines, alignment, [{ start: 0.2, end: 0.3 }]);

  expect(first?.end).toBeCloseTo(1.7);
  expect(second?.start).toBeCloseTo(1.7);
});
