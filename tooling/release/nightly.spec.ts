import { expect, test } from "vitest";
import { nextNightly } from "./nightly.ts";

test("numbers a nightly after the last one of the same version", () => {
  const tags = ["", "porcelain-v2.0.0-beta.9", "porcelain-v2.0.0-beta.10", "tastik-v2.0.0-beta.30"];
  expect(nextNightly("2.0.0", tags)).toEqual({
    last: "porcelain-v2.0.0-beta.10",
    next: "porcelain-v2.0.0-beta.11",
  });
  expect(nextNightly("2.0.1", tags)).toEqual({
    last: undefined,
    next: "porcelain-v2.0.1-beta.1",
  });
});
