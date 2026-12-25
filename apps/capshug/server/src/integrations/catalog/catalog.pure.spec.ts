import { expect, test } from "vitest";
import { suggestedStart } from "./catalog.pure.ts";

test("searches the catalog only from two letters on", () => {
  expect(suggestedStart("")).toBeNull();
  expect(suggestedStart("  d  ")).toBeNull();
  expect(suggestedStart("é")).toBeNull();
  expect(suggestedStart("Dí")).toBe("di");
  expect(suggestedStart("  LOSARTANA   Potás ")).toBe("losartana potas");
});
