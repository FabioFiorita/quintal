import { expect, test } from "vitest";
import { addDays, atWallClock, readDate, readTime, writeDate, writeTime } from "./dates.ts";

test("writes and reads a date in each language's order", () => {
  expect(writeDate("2026-12-04", "en")).toBe("12/04/2026");
  expect(writeDate("2026-12-04", "pt-BR")).toBe("04/12/2026");
  expect(readDate("12/04/2026", "en")).toBe("2026-12-04");
  expect(readDate("4/12/2026", "pt-BR")).toBe("2026-12-04");
  expect(readDate("4-12-2026", "pt-BR")).toBe("2026-12-04");
});

test("refuses a date that doesn't exist or isn't a date", () => {
  expect(readDate("31/02/2026", "pt-BR")).toBeNull();
  expect(readDate("yesterday", "en")).toBeNull();
  expect(readDate("12/04/26", "en")).toBeNull();
});

test("counts days across months and years", () => {
  expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

test("writes a time the way each language reads it", () => {
  expect(writeTime("20:30", "en")).toMatch(/^8:30\sPM$/);
  expect(writeTime("08:00", "pt-BR")).toBe("08:00");
});

test("reads a typed time in 24 hours or with AM and PM", () => {
  expect(readTime("8")).toBe("08:00");
  expect(readTime("08:30")).toBe("08:30");
  expect(readTime("20h")).toBe("20:00");
  expect(readTime("20h15")).toBe("20:15");
  expect(readTime("8:30 PM")).toBe("20:30");
  expect(readTime(writeTime("20:30", "en"))).toBe("20:30");
  expect(readTime("12 am")).toBe("00:00");
  expect(readTime("12:15 pm")).toBe("12:15");
});

test("refuses a time the clock doesn't have", () => {
  expect(readTime("24:00")).toBeNull();
  expect(readTime("8:60")).toBeNull();
  expect(readTime("13 pm")).toBeNull();
  expect(readTime("noon")).toBeNull();
});

test("a day and time on the wall clock become one moment", () => {
  expect(new Date(atWallClock("2026-12-10")).getHours()).toBe(0);
  expect(new Date(atWallClock("2026-12-10", "09:30")).getMinutes()).toBe(30);
});
