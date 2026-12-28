import type { Comment } from "@porcelain/contracts";
import { parsePatch } from "@porcelain/contracts/rules";
import { expect, test } from "vitest";
import { type LinesTarget, placeComments } from "./comments.ts";

const patch = `diff --git a/clock.ts b/clock.ts
--- a/clock.ts
+++ b/clock.ts
@@ -1,3 +1,3 @@
 const a = 1;
-const b = 2;
+const b = 3;
 const c = 4;
`;
const before = "const a = 1;\nconst b = 2;\nconst c = 4;\n";
const comment = (target: Partial<LinesTarget>): Comment => ({
  id: "one",
  topicId: "topic",
  target: {
    on: "lines",
    path: "clock.ts",
    side: "after",
    startLine: 2,
    endLine: 2,
    excerpt: "const b = 3;",
    ...target,
  },
  headSha: "abc1234",
  messages: [],
  done: false,
  createdAt: "2026-01-05T12:00:00.000Z",
});

const place = (
  target: Partial<LinesTarget>,
  after = "const a = 1;\nconst b = 3;\nconst c = 4;\n",
) =>
  placeComments(
    [comment(target)],
    { path: "clock.ts", hunks: parsePatch(patch)[0]!.hunks, before, after },
    null,
  ).map(({ side, startLine, endLine, changed }) => ({ side, startLine, endLine, changed }));

test("a comment follows its lines when code moves above them", () => {
  const moved = "// clock\n\nconst a = 1;\nconst b = 3;\n";
  expect(place({}, moved)).toEqual([{ side: "after", startLine: 4, endLine: 4, changed: false }]);
});

test("a comment stays near its place and says so when its lines changed", () => {
  const rewritten = "const a = 1;\n";
  expect(place({}, rewritten)).toEqual([
    { side: "after", startLine: 1, endLine: 1, changed: true },
  ]);
});

test("a comment on removed lines stays with them", () => {
  const removed = { side: "before", excerpt: "const b = 2;" } as const;
  expect(place(removed)).toEqual([{ side: "before", startLine: 2, endLine: 2, changed: false }]);
  expect(place({ path: "other.ts" })).toEqual([]);
});
