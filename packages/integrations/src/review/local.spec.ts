import { describe } from "vitest";
import { createLocalStoreReview } from "./local.ts";
import { testStoreReview } from "./testing.ts";

describe("local store review", () => {
  testStoreReview(({ available }) => createLocalStoreReview({ available }));
});
