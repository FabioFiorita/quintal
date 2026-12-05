import { purchasesUserId, type PurchasesUserId } from "@quintal/subscriptions/client";
import { expect, expectTypeOf, test } from "vitest";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";

test("SUB-11: the store knows a purchase by the account id the server checks", async () => {
  const session = await createLocalCapshugClient({ newId: () => crypto.randomUUID() }).session();
  if (!session) throw new Error("The local client starts signed in.");
  expect(purchasesUserId(session)).toBe(session.account.id);
});

test("only an id made from a session can identify a purchaser", () => {
  expectTypeOf<string>().not.toExtend<PurchasesUserId>();
  expectTypeOf<`${string}@${string}`>().not.toExtend<PurchasesUserId>();
});
