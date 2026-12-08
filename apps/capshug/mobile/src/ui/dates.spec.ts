import { expect, test } from "vitest";
import {
  addDays,
  atWallClock,
  localDate,
  localTime,
  wallClock,
  writeDay,
  writeTime,
  writeWeekday,
} from "./dates.ts";

test("counts days across months and years", () => {
  expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

test("writes a day the way each language reads it", () => {
  expect(writeDay("2026-12-04", "en")).toBe("Dec 4, 2026");
  expect(writeDay("2026-12-04", "pt-BR")).toBe("4 de dez. de 2026");
});

test("writes a weekday with its day and month, without the year, the way each language reads it", () => {
  expect(writeWeekday("2026-12-04", "en")).toBe("Friday, December 4");
  expect(writeWeekday("2026-12-04", "pt-BR")).toBe("sexta-feira, 4 de dezembro");
});

test("writes a time the way each language reads it, unless the phone says otherwise", () => {
  expect(writeTime("20:30", "en", null)).toMatch(/^8:30\sPM$/);
  expect(writeTime("08:00", "pt-BR", null)).toBe("08:00");
  expect(writeTime("20:30", "en", true)).toBe("20:30");
  expect(writeTime("20:30", "pt-BR", false)).toMatch(/^08:30\sPM$/);
  expect(writeTime("00:15", "en", false)).toMatch(/^12:15\sAM$/);
});

test("a picked day and time come back as the same day and time on the wall", () => {
  const picked = wallClock("2026-12-31", "23:45");
  expect(localDate(picked.getTime())).toBe("2026-12-31");
  expect(localTime(picked)).toBe("23:45");
  expect(localDate(wallClock("2027-01-01").getTime())).toBe("2027-01-01");
});

test("a day and time on the wall clock become one moment", () => {
  expect(new Date(atWallClock("2026-12-10")).getHours()).toBe(0);
  expect(new Date(atWallClock("2026-12-10", "09:30")).getMinutes()).toBe(30);
});
