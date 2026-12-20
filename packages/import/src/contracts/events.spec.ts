import { expect, test } from "vitest";
import { importEvent } from "./index.ts";

test("keeps names, notes and anything else from the old data out of the events", () => {
  expect(
    importEvent("import_completed", {
      already_imported: false,
      adjusted: 2,
      left_behind: 0,
      lists: ["Groceries"],
    } as never),
  ).toEqual({
    event: "import_completed",
    properties: { already_imported: false, adjusted: 2, left_behind: 0 },
  });
  expect(() => importEvent("import_failed", { code: "Ana's lists" })).toThrow();
});
