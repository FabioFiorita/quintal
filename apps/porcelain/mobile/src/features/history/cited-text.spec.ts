import type { HistoryCitation } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { citedText } from "./cited-text.ts";

const commit = (mark: string): HistoryCitation => ({
  kind: "commit",
  mark,
  sha: "a".repeat(40),
  subject: "Hold the seat",
  author: "Ana",
  authoredAt: "2026-01-05T09:00:00Z",
  note: "",
});

test("a sentence reads without its marks and keeps only the citations it names", () => {
  const [seat, bank, unused] = [commit("seat"), commit("bank"), commit("unused")];
  expect(
    citedText("The seat waits [[seat]], as the bank asks [[bank]]. [[gone]]", [bank, unused, seat]),
  ).toEqual({ words: "The seat waits, as the bank asks.", cited: [bank, seat] });
});
