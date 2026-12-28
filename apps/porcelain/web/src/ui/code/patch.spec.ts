import { expect, test } from "vitest";
import { linesOf } from "@porcelain/contracts/rules";
import { parsePatch, sectionsOf } from "./patch.pure.ts";

const patch = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -2,3 +2,4 @@ one
 two
-const oldName = 3;
+const newName = 3;
+added
 four
@@ -9 +10 @@ eight
-nine
+NINE
`;
const after = linesOf(
  "one\ntwo\nconst newName = 3;\nadded\nfour\nfive\nsix\nseven\neight\nNINE\nten\n",
);
const [file] = parsePatch(patch);

test("a patch keeps both line numbers and marks the whole word that changed", () => {
  expect(file?.path).toBe("src/a.ts");
  expect(file?.hunks[0]?.rows).toEqual([
    { kind: "same", before: 2, after: 2, text: "two" },
    {
      kind: "removed",
      before: 3,
      after: null,
      text: "const oldName = 3;",
      mark: { from: 6, to: 13 },
    },
    {
      kind: "added",
      before: null,
      after: 3,
      text: "const newName = 3;",
      mark: { from: 6, to: 13 },
    },
    { kind: "added", before: null, after: 4, text: "added" },
    { kind: "same", before: 4, after: 5, text: "four" },
  ]);
});

test("hidden lines are always counted, and a citation opens the ones it needs", () => {
  const hunks = file?.hunks ?? [];
  const gaps = (from: Parameters<typeof sectionsOf>[1], cited: Parameters<typeof sectionsOf>[2]) =>
    sectionsOf(hunks, from, cited).filter(({ kind }) => kind === "gap");
  expect(gaps(after, [])).toEqual([{ kind: "gap", from: 6, to: 9 }]);
  expect(gaps(after, [{ from: 6, to: 7 }])).toEqual([]);
  expect(gaps(null, [])).toEqual([
    { kind: "gap", from: 1, to: 1 },
    { kind: "gap", from: 6, to: 9 },
  ]);
});
