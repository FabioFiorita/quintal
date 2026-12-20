import { expect, test } from "vitest";
import { importEventSchemas } from "./index.ts";

test("keeps names, notes and anything else from the old data out of the events", () => {
  expect(
    importEventSchemas.import_completed.parse({
      already_imported: false,
      adjusted: 2,
      left_behind: 0,
      lists: ["Groceries"],
    }),
  ).toEqual({ already_imported: false, adjusted: 2, left_behind: 0 });
  expect(importEventSchemas.import_failed.safeParse({ code: "Ana's lists" }).success).toBe(false);
});
