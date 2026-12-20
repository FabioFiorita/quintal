import { limits } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { expect, test } from "vitest";
import { copyName } from "./copy-name.ts";

test("shortens a long name so the copy still fits", () => {
  const copy = copyName(translator("en"), "x".repeat(limits.nameLength));
  expect(copy.length).toBeLessThanOrEqual(limits.nameLength);
  expect(copy.endsWith(" copy")).toBe(true);
});
