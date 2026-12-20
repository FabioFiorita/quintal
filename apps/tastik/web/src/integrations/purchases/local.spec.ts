import { describe } from "vitest";
import { createLocalPurchases } from "./local.ts";
import { testPurchases } from "./testing.ts";

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ locale: "en" }).purchases);
});
