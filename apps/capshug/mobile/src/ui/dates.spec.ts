import { afterEach, expect, test, vi } from "vitest";
import { addDays, atWallClock, localDate, localTime, phoneDate, writeTime } from "./dates.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

test("counts days across months and years", () => {
  expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

const times = ["00:15", "08:00", "13:36", "20:30"];
const twelveHours = ["12:15 AM", "8:00 AM", "1:36 PM", "8:30 PM"];
const paddedTwelveHours = ["12:15 AM", "08:00 AM", "01:36 PM", "08:30 PM"];

test.for([
  { locale: "en", phone: "24-hour", uses24hourClock: true, written: times },
  { locale: "pt-BR", phone: "24-hour", uses24hourClock: true, written: times },
  { locale: "en", phone: "12-hour", uses24hourClock: false, written: twelveHours },
  { locale: "pt-BR", phone: "12-hour", uses24hourClock: false, written: paddedTwelveHours },
  { locale: "en", phone: "unknown", uses24hourClock: null, written: twelveHours },
  { locale: "pt-BR", phone: "unknown", uses24hourClock: null, written: times },
])("writes times in $locale on a phone with a $phone clock", (example) => {
  const { locale, uses24hourClock, written } = example;
  expect(times.map((time) => writeTime(time, locale, uses24hourClock).replace(/\s/u, " "))).toEqual(
    written,
  );
});

test("follows the phone's clock where Hermes on iPhone drops the hour cycle next to a time style", () => {
  const { DateTimeFormat } = Intl;
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function likeHermes(locale, options = {}) {
    const { hourCycle, ...rest } = options;
    return new DateTimeFormat(locale, options.timeStyle ? rest : { ...rest, hourCycle });
  });
  expect(writeTime("13:36", "en", true)).toBe("13:36");
  expect(writeTime("13:36", "pt-BR", false)).toMatch(/^01:36\sPM$/);
});

test("a picked day and time come back as the same day and time on the wall", () => {
  const picked = phoneDate("2026-12-31", "23:45");
  expect(localDate(picked.getTime())).toBe("2026-12-31");
  expect(localTime(picked)).toBe("23:45");
  expect(localDate(phoneDate("2027-01-01").getTime())).toBe("2027-01-01");
});

test("a day and time on the wall clock become one moment", () => {
  expect(new Date(atWallClock("2026-12-10")).getHours()).toBe(0);
  expect(new Date(atWallClock("2026-12-10", "09:30")).getMinutes()).toBe(30);
});

test("just after the clocks go forward, a time is still the one on the wall", () => {
  expect(atWallClock("2026-03-08", "03:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
});
