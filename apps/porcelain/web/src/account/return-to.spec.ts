import { expect, test } from "vitest";
import { returnTo } from "./return-to.ts";

test("a sign-in returns to a page of Porcelain and nowhere else", () => {
  expect(returnTo.parse("/link/abc")).toBe("/link/abc");
  for (const elsewhere of ["//evil.example", "/\\evil.example", "https://evil.example", "evil"]) {
    expect(returnTo.parse(elsewhere)).toBeUndefined();
  }
});
