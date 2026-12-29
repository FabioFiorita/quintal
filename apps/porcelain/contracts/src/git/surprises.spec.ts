import { expect, test } from "vitest";
import { madeGroupsSchema } from "./schemas.ts";

const surprise = { text: "A line", why: "", path: "a.ts", side: "after", line: 1 };

test("an app that is behind still shows a kind of surprise it doesn't know", () => {
  const { surprises } = madeGroupsSchema.shape;
  expect(surprises.parse([{ ...surprise, kind: "newer" }])).toEqual([
    { ...surprise, kind: "other" },
  ]);
  expect(
    surprises.parse(Array.from({ length: 40 }, () => ({ ...surprise, kind: "added" }))),
  ).toHaveLength(40);
});
