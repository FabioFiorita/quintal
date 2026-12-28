import { parsePatch } from "@porcelain/contracts/rules";
import { expect, test } from "vitest";
import { diffItems, fileItems, firstCited, type CitedLines } from "./items.ts";

const lines = Array.from({ length: 30 }, (_, index) => `line ${index + 1}`);
const after = lines.with(1, "line two").join("\n");
const patch = `diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -1,3 +1,3 @@
 line 1
-line 2
+line two
 line 3
`;
const cited: CitedLines = { startLine: 20, endLine: 21, note: "", tone: "amber" };

test("a citation outside the change is revealed, marked and easy to find", () => {
  const items = diffItems({
    hunks: parsePatch(patch)[0]?.hunks ?? [],
    after,
    opened: [],
    beforeTokens: null,
    afterTokens: null,
    cited,
  });
  expect(items.map((item) => (item.kind === "gap" ? [item.from, item.to] : item.number))).toEqual([
    1,
    2,
    2,
    3,
    [4, 16],
    17,
    18,
    19,
    20,
    21,
    22,
    23,
    24,
    [25, 30],
  ]);
  const at = firstCited(items);
  expect(items.slice(at, at + 3)).toMatchObject([
    { number: 20, cited: "amber" },
    { number: 21, cited: "amber" },
    { number: 22, cited: undefined },
  ]);
});

test("a whole file keeps its line numbers and marks the cited lines", () => {
  const items = fileItems(after, null, cited);
  expect(items).toHaveLength(30);
  expect(firstCited(items)).toBe(19);
});
