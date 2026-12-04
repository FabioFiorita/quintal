import { limits, scheduleErrorCodes } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import { scheduleProblem } from "./problems.ts";

test.each(["en", "pt-BR"] as const)("every schedule error has its own sentence in %s", (locale) => {
  const t = translator(locale);
  const sentences = scheduleErrorCodes.map((code) => scheduleProblem(t, code));
  expect(new Set(sentences).size).toBe(scheduleErrorCodes.length);
  for (const sentence of sentences) expect(sentence).not.toMatch(/schedule[._]|\{\{/);
});

test("the repeat limit says the contract's numbers", () => {
  const sentence = scheduleProblem(translator("en"), "schedule_every_too_large");
  expect(sentence).toBe(
    `Repeat at most every ${limits.every.day} days, ${limits.every.week} weeks, ${limits.every.month} months or ${limits.every.year} years.`,
  );
});
