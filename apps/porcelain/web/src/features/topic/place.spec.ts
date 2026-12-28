import { expect, test } from "vitest";
import { placeSchema } from "./place.ts";

test("keeps names made only of digits, which the router reads as numbers", () => {
  expect(placeSchema.parse({ claim: 1, find: 204, from: "6", evidence: "" })).toMatchObject({
    claim: "1",
    find: "204",
    from: 6,
    evidence: undefined,
  });
});
