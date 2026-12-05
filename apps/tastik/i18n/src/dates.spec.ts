import { describe, expect, it } from "vitest";
import { calendarDays, resetDays } from "./dates.ts";

describe("resetDays", () => {
  it("names the first of the month a monthly limit resets on, in each language", () => {
    expect(resetDays("en")("2027-01-01T00:00:00.000Z")).toBe("January 1");
    expect(resetDays("pt-BR")("2027-01-01T00:00:00.000Z")).toBe("1 de janeiro");
  });
});

describe("calendarDays", () => {
  it("names the day something happened, with its year, in each language", () => {
    expect(calendarDays("en")("2026-12-05T12:00:00.000Z")).toBe("December 5, 2026");
    expect(calendarDays("pt-BR")("2026-12-05T12:00:00.000Z")).toBe("5 de dezembro de 2026");
  });
});
