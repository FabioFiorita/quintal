import { expect, test } from "vitest";
import { localNextDoseAt } from "./local-next-dose.ts";

const saoPaulo = "America/Sao_Paulo";
const effectiveFrom = "2026-12-01T00:00:00.000Z";

function times(extra: object) {
  return {
    rule: {
      kind: "times" as const,
      startsOn: "2026-12-01",
      times: [{ time: "08:00", amount: 1 }],
      every: 1,
      unit: "day" as const,
      weekdays: null,
      cycle: null,
      ...extra,
    },
    effectiveFrom,
  };
}

test("the local client's next dose follows weekdays, repeats and the course end", () => {
  const friday = "2026-12-04T12:00:00.000Z";
  expect(localNextDoseAt([times({})], saoPaulo, friday, null)).toBe("2026-12-05T11:00:00.000Z");
  expect(localNextDoseAt([times({ unit: "week", weekdays: [1, 3] })], saoPaulo, friday, null)).toBe(
    "2026-12-07T11:00:00.000Z",
  );
  expect(localNextDoseAt([times({ every: 3 })], saoPaulo, friday, null)).toBe(
    "2026-12-07T11:00:00.000Z",
  );
  expect(localNextDoseAt([times({})], saoPaulo, friday, "2026-12-05T00:00:00.000Z")).toBeNull();
  expect(
    localNextDoseAt(
      [
        {
          rule: {
            kind: "interval",
            startsOn: "2026-12-04",
            everyHours: 8,
            first: { time: "06:00", amount: 1 },
          },
          effectiveFrom,
        },
      ],
      saoPaulo,
      friday,
      null,
    ),
  ).toBe("2026-12-04T17:00:00.000Z");
});
