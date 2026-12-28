import { expect, test } from "vitest";
import { arrangeFiles } from "./arrange.ts";

const paths = [
  "apps/crew/a.ts",
  "apps/crew/b.ts",
  "apps/crew/old/c.ts",
  "apps/office/d.ts",
  "libs/e.ts",
  "vendor/keep/f.ts",
  "vendor/g.ts",
];

test("pinned and touched folders come first, hidden ones apart, and a choice inside a folder wins", () => {
  const arranged = arrangeFiles(
    paths,
    ["apps/crew/a.ts"],
    [
      { path: "libs", place: "pinned", by: "person" },
      { path: "vendor", place: "hidden", by: "agent" },
      { path: "vendor/keep", place: "pinned", by: "person" },
    ],
  );
  expect(arranged).toEqual({
    pinned: [
      { path: "libs", files: ["libs/e.ts"] },
      { path: "vendor/keep", files: ["vendor/keep/f.ts"] },
    ],
    touched: ["apps/crew/a.ts", "apps/crew/b.ts"],
    other: ["apps/crew/old/c.ts", "apps/office/d.ts"],
    hidden: [{ path: "vendor", files: ["vendor/g.ts"] }],
  });
});
