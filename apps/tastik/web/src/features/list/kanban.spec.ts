import { expect, test } from "vitest";
import { movedCard, type Columns } from "./kanban.ts";

const columns: Columns = { todo: ["a", "b", "c"], doing: ["d"], done: [] };

test("a card dropped in another column goes in front of the card below it", () => {
  expect(movedCard(columns, { todo: ["a", "c"], doing: ["b", "d"], done: [] })).toEqual({
    itemId: "b",
    move: { before: "d", stage: "doing" },
  });
  expect(movedCard(columns, { todo: ["b", "c"], doing: ["d"], done: ["a"] })).toEqual({
    itemId: "a",
    move: { before: null, stage: "done" },
  });
});

test("a card moved within its column keeps the order it was dropped in", () => {
  expect(movedCard(columns, { todo: ["c", "a", "b"], doing: ["d"], done: [] })).toEqual({
    itemId: "c",
    move: { before: "a", stage: "todo" },
  });
  expect(movedCard(columns, columns)).toBeUndefined();
});
