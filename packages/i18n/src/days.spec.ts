import { expect, test } from "vitest";
import { dayAndMonth, dayMonthAndYear } from "./days.ts";

test("names a day in each language, in UTC unless a time zone is given", () => {
  const newYear = "2027-01-01T00:00:00.000Z";
  expect(dayAndMonth("en", newYear)).toBe("January 1");
  expect(dayAndMonth("pt-BR", newYear)).toBe("1 de janeiro");
  expect(dayAndMonth("en", "2027-01-01")).toBe("January 1");
  expect(dayAndMonth("en", newYear, "America/Sao_Paulo")).toBe("December 31");
  expect(dayMonthAndYear("en", "2027-01-15T12:00:00.000Z")).toBe("January 15, 2027");
});
