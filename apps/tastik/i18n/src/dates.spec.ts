import { describe, expect, it } from "vitest";
import { resetDays } from "./dates.ts";

describe("resetDays", () => {
  it("names the first of the month a monthly limit resets on, in each language", () => {
    expect(resetDays("en")("2027-01-01T00:00:00.000Z")).toBe("January 1");
    expect(resetDays("pt-BR")("2027-01-01T00:00:00.000Z")).toBe("1 de janeiro");
  });
});
