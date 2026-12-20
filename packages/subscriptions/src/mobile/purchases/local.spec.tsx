import { describe } from "vitest";
import { createLocalPurchases } from "./local.tsx";
import { testPurchases } from "./testing.ts";

const labels = { yearly: "$19.99 a year", monthly: "$3.99 a month", restore: "Restore purchases" };

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ labels }).purchases);
});
