import { parsePatch } from "@porcelain/contracts/rules";
import { expect, test } from "vitest";
import {
  diffItems,
  fileItems,
  firstShown,
  type CitedLines,
  type CodeItem,
  type CodeNote,
} from "./items.ts";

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
const describe = (item: CodeItem) => {
  if (item.kind === "gap") return [item.from, item.to];
  return item.kind === "note" ? item.note.id : item.number;
};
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
  expect(items.map(describe)).toEqual([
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
  const at = firstShown(items);
  expect(items.slice(at, at + 3)).toMatchObject([
    { number: 20, cited: "amber" },
    { number: 21, cited: "amber" },
    { number: 22, cited: undefined },
  ]);
});

test("a line the change removed is marked on its own side", () => {
  const items = diffItems({
    hunks: parsePatch(patch)[0]?.hunks ?? [],
    after,
    opened: [],
    beforeTokens: null,
    afterTokens: null,
    cited: { startLine: 2, endLine: 2, side: "before", note: "", tone: "amber" },
  });
  expect(items.filter((item) => item.kind === "line" && item.cited)).toMatchObject([
    { number: 2, change: "removed", cited: "amber" },
  ]);
  expect(items[firstShown(items)]).toMatchObject({ change: "removed" });
});

test("a whole file keeps its line numbers and marks the cited lines", () => {
  const items = fileItems(after, null, cited);
  expect(items).toHaveLength(30);
  expect(firstShown(items)).toBe(19);
});

test("a comment sits under its last line, on its own side, and opens the lines it is about", () => {
  const note = (id: string, side: CodeNote["side"], startLine: number, endLine: number) =>
    ({
      id,
      side,
      startLine,
      endLine,
      words: "",
      state: "",
      glyph: "comment",
      tone: "quiet",
    }) as const;
  const notes = [
    note("old", "before", 2, 2),
    note("new", "after", 2, 2),
    note("far", "after", 9, 10),
  ];
  const hunks = parsePatch(patch)[0]?.hunks ?? [];
  const shown = { hunks, after, opened: [], beforeTokens: null, afterTokens: null };
  const items = diffItems({ ...shown, cited: undefined, notes });
  expect(items.map(describe)).toEqual([1, 2, "old", 2, "new", 3, [4, 8], 9, 10, "far", [11, 30]]);
  expect(firstShown(items, "far")).toBe(9);
});
