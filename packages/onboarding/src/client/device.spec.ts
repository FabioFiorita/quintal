import { memoryStorage } from "@quintal/api/client/local";
import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { z } from "zod";
import { keptUntilSignOut } from "./index.ts";

const atAccount = { step: "save_list", answers: { goal: ["packing"] }, method: "apple" } as const;
const sessionKey = ["app", "session"];
const listSchema = z.object({ name: z.string().trim().min(1) });

function ana(emailVerified: boolean) {
  return {
    account: {
      id: "ana",
      email: "ana@example.com",
      name: "",
      emailVerified,
      twoFactorEnabled: false,
    },
  };
}

function firstRun(storage = memoryStorage()) {
  return keptUntilSignOut(storage, ({ journey, value }) => ({
    first: journey({ id: "first_run" }),
    other: journey({ id: "other_run" }),
    list: value("first_run.list", listSchema),
  }));
}

async function leftOff(session: unknown) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(sessionKey, session);
  const { first, list, forgetOnSignOut } = firstRun();
  forgetOnSignOut(queryClient, sessionKey);
  await first.save(atAccount);
  await list.save({ name: "Lisbon" });
  return { queryClient, left: async () => [await first.saved(), await list.saved()] };
}

test("keeps where this device left a flow, for that flow only", async () => {
  const storage = memoryStorage();
  const { first, other } = firstRun(storage);
  expect(await first.saved()).toBeNull();
  await first.save(atAccount);
  expect(await firstRun(storage).first.saved()).toEqual(atAccount);
  expect(await other.saved()).toBeNull();
  await other.save(atAccount);
  await first.forget();
  expect(await first.saved()).toBeNull();
  expect(await other.saved()).toEqual(atAccount);
});

test("keeps a value as it was typed, and refuses one that doesn't fit", async () => {
  const storage = memoryStorage();
  const { list } = firstRun(storage);
  await expect(list.save({ name: " " })).rejects.toBeInstanceOf(z.ZodError);
  expect(await list.saved()).toBeNull();
  await list.save({ name: " Lisbon " });
  expect(await firstRun(storage).list.saved()).toEqual({ name: " Lisbon " });
});

test("forgets everything it kept when the device signs out, so the next person starts fresh", async () => {
  const { queryClient, left } = await leftOff(ana(true));
  expect(await left()).toEqual([atAccount, { name: "Lisbon" }]);
  queryClient.setQueryData(sessionKey, null);
  expect(await left()).toEqual([null, null]);
});

test("keeps the first run when someone signs in, which finishes its account step", async () => {
  const { queryClient, left } = await leftOff(null);
  queryClient.setQueryData(sessionKey, ana(true));
  expect(await left()).toEqual([atAccount, { name: "Lisbon" }]);
});

test("keeps the first run when an account that was never confirmed signs out, so a mistyped email can be changed", async () => {
  const { queryClient, left } = await leftOff(ana(false));
  queryClient.setQueryData(sessionKey, null);
  expect(await left()).toEqual([atAccount, { name: "Lisbon" }]);
});
