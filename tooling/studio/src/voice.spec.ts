import { expect, it } from "vitest";
import { cutLines, pronounced } from "./voice.ts";

function spokenAt(places: readonly { said: string; start: number; end: number }[]) {
  return places.flatMap(({ said, start, end }) => {
    const words = said.split(" ");
    const step = (end - start) / words.length;
    return words.map((text, at) => ({
      text,
      start: start + at * step,
      end: start + (at + 1) * step,
    }));
  });
}

const lines = ["Conhece o Capshug?", "Tastik é uma lista."];
const words = spokenAt([
  { said: pronounced("Conhece o Capshug?"), start: 0, end: 1.5 },
  { said: pronounced("Tastik é uma lista."), start: 1.9, end: 3 },
]);

it("cuts between sentences in the pause that was heard, even when the reported time is late", () => {
  const cut = cutLines(lines, words, [
    { start: 0.6, end: 0.7 },
    { start: 1.5, end: 1.6 },
  ]);

  expect(cut).toEqual([
    { line: "Conhece o Capshug?", start: 0, end: expect.closeTo(1.55) },
    { line: "Tastik é uma lista.", start: expect.closeTo(1.55), end: expect.closeTo(3.3) },
  ]);
});

it("cuts at the reported times when no pause is near", () => {
  const [first, second] = cutLines(lines, words, [{ start: 0.2, end: 0.3 }]);

  expect(first?.end).toBeCloseTo(1.7);
  expect(second?.start).toBeCloseTo(1.7);
});

it("refuses words that are not the script's", () => {
  expect(() => cutLines(lines, words.slice(1), [])).toThrow("not the ones in the script");
});
