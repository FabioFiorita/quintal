import { expect, test } from "vitest";
import { placeSchema } from "./place.ts";

test("keeps names made only of digits, which the router reads as numbers", () => {
  expect(placeSchema.parse({ comment: 1, find: 204, from: "6", evidence: "" })).toMatchObject({
    comment: "1",
    find: "204",
    from: 6,
    evidence: undefined,
  });
});
