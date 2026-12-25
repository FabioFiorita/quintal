import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@capshug/contracts/rules";
import { writeTime } from "@capshug/i18n/dates";
import { atWallClock, localDate, phoneDate, wallTimeIn } from "./dates.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

test("counts days across months and years", () => {
  expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

test("follows the phone's clock where Hermes on iPhone drops the hour cycle next to a time style", () => {
  const { DateTimeFormat } = Intl;
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function likeHermes(locale, options = {}) {
    const { hourCycle, ...rest } = options;
    return new DateTimeFormat(locale, options.timeStyle ? rest : { ...rest, hourCycle });
  });
  expect(writeTime("en", "13:36", true)).toBe("13:36");
  expect(writeTime("pt-BR", "13:36", false)).toMatch(/^01:36\sPM$/);
});

test("a picked day and time come back as the same day and time on the wall", () => {
  const picked = phoneDate("2026-12-31", "23:45");
  expect(localDate(picked.getTime())).toBe("2026-12-31");
  expect(wallTimeIn(picked.toISOString())).toBe("23:45");
  expect(localDate(phoneDate("2027-01-01").getTime())).toBe("2027-01-01");
});

test("just after the clocks go forward, a time is still the one on the wall", () => {
  expect(atWallClock("2026-03-08", "03:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
  expect(atWallClock("2026-09-06", "00:00", "America/Santiago")).toBe("2026-09-06T04:00:00.000Z");
});
