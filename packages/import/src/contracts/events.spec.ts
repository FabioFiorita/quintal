import { expect, test } from "vitest";
import { importEvent, importEventSchemas } from "./index.ts";

test("names the import events a product spreads into its analytics schemas", () => {
  expect(Object.keys(importEventSchemas)).toEqual([
    "import_offered",
    "import_declined",
    "import_started",
    "import_completed",
    "import_failed",
    "import_checked",
  ]);
});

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

test("says what the check for old data found only in fixed codes", () => {
  const found = {
    result: "ready",
    current_store: "has_data",
    older_store: "none",
    stores: "current",
  } as const;
  expect(importEvent("import_checked", { ...found, medicines: 4 } as never)).toEqual({
    event: "import_checked",
    properties: found,
  });
  expect(() => importEvent("import_checked", { ...found, result: "Losartana" } as never)).toThrow();
});
