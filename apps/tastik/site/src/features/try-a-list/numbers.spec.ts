import { describe, expect, it } from "vitest";
import { numbers } from "./numbers.ts";

describe("list numbers", () => {
  it("writes a negative amount with a minus sign, not a hyphen", () => {
    expect(numbers("en")(-24)).toBe("−24");
    expect(numbers("pt-BR")(-36.8)).toBe("−36,8");
  });

  it("groups and rounds the way each language does", () => {
    expect(numbers("en")(1500)).toBe("1,500");
    expect(numbers("pt-BR")(1500)).toBe("1.500");
    expect(numbers("en")(520.8)).toBe("520.8");
    expect(numbers("en")(1 / 3)).toBe("0.33");
  });
});
