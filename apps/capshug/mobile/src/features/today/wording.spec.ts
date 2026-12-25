import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import { nextDoseText } from "./wording.ts";

test("a weekly dose names its date, so it isn't read as today", () => {
  const next = (at: string) =>
    nextDoseText(
      translator("en"),
      "en",
      { writeTime: (time) => time },
      "2026-12-04",
      at,
      "America/Sao_Paulo",
    );
  expect(next("2026-12-10T11:00:00.000Z")).toContain("Thursday");
  expect(next("2026-12-11T11:00:00.000Z")).not.toContain("Friday");
  expect(next("2026-12-11T11:00:00.000Z")).toContain("11");
});
