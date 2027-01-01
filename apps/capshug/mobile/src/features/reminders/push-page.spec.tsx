import { expect, test } from "vitest";
import { pushPageLink } from "./push-page.ts";

const [losartana, metformina] = [crypto.randomUUID(), crypto.randomUUID()];

test("REM-12: the refill reminder opens the one medicine it names, or Medicines when it names several", () => {
  expect(pushPageLink({ kind: "low_stock", medicineIds: [losartana] })).toBe(
    `capshug://(tabs)/(medicines)/medicines/${losartana}`,
  );
  expect(pushPageLink({ kind: "low_stock", medicineIds: [losartana, metformina] })).toBe(
    "capshug://(tabs)/(medicines)/medicines",
  );
});

test("REM-13: the reminder that a course is ending opens its medicine", () => {
  expect(pushPageLink({ kind: "course_end", medicineId: losartana })).toBe(
    `capshug://(tabs)/(medicines)/medicines/${losartana}`,
  );
});
