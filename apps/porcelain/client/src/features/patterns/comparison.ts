import type { Pattern, Reading } from "@porcelain/contracts";
import { useState } from "react";
import { type ComparedWay, comparisonOf, type Goal, type Language, threadFor } from "./patterns.ts";

export function useComparison(
  language: Language,
  reading: Reading,
  pattern: Pattern,
  chosen: number | undefined,
) {
  const [opened, open] = useState<Readonly<Record<number, string>>>({});
  const { side, beside, ...shown } = comparisonOf(language.t, pattern, chosen);
  const withFile = (one: ComparedWay) => ({ ...one, path: opened[one.way] ?? one.path });
  const compared = { side: withFile(side), beside: beside && withFile(beside) };
  return {
    ...shown,
    ...compared,
    sides: [compared.beside, compared.side].filter((one) => one !== undefined),
    openFile: (way: number, path: string) => open({ ...opened, [way]: path }),
    threadTo: (goal: Goal) => threadFor(language, reading, pattern, goal, compared),
  };
}
