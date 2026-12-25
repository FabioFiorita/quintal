import { changeCachedQuery, offlineClient, restoreCachedQuery } from "@quintal/api/client";
import { QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import type { AccountProduct } from "./account.ts";
import { localAccount, localPassword } from "./adapters/local.ts";
import { deleteAccountMutationOptions } from "./delete-account.ts";
import { endSession, sessionKey, sessionQueryOptions } from "./session.ts";
import { signInMutationOptions } from "./sign-in.ts";
import { signOutMutationOptions } from "./sign-out.ts";
import { signedInDevicesQueryOptions } from "./signed-in-devices.ts";

const product: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, { error }) => Object.assign(new Error(error), { status, code: error }),
    malformed: (status) => new Error(`Malformed HTTP ${status}`),
  },
};

const listsKey = ["example", "lists"] as const;
const devicesKey = signedInDevicesQueryOptions(
  { signedInDevices: async () => [] },
  "example",
).queryKey;
const listChange = { mutationKey: ["example", "list-change"], scope: { id: "list-change" } };

const { createQueryClient } = offlineClient({
  prefix: "example",
  queries: {},
  queuedChanges: [{ change: listChange, variables: z.string(), options: () => listChange }],
  sessionKey: sessionKey("example"),
  endSession: () => {},
  checkSession: async () => undefined,
  offlineError: () => new Error("offline"),
});

function signedIn({ offline = false } = {}) {
  const queryClient = createQueryClient(undefined);
  const client = localAccount({ account: "ana@example.com" }, product, async (operation) => {
    if (offline && operation === "signOut") throw new TypeError("Failed to fetch");
  }).methods;
  queryClient.setQueryData(listsKey, ["Packing"]);
  queryClient.setQueryData(devicesKey, []);
  queryClient.setQueryData(["other", "lists"], ["Kept"]);
  const run = (options: object, variables?: unknown) =>
    queryClient.getMutationCache().build(queryClient, options).execute(variables);
  queryClient.getMutationCache().build(queryClient, listChange);
  const changes = () => queryClient.getMutationCache().findAll({ mutationKey: ["example"] });
  return { queryClient, changes, client, run };
}

function forgot({ queryClient, changes }: ReturnType<typeof signedIn>) {
  expect(changes()).toEqual([]);
  expect(queryClient.getQueryData(listsKey)).toBeUndefined();
  expect(queryClient.getQueryData(devicesKey)).toBeUndefined();
  expect(queryClient.getQueryData(["other", "lists"])).toEqual(["Kept"]);
  expect(queryClient.getQueryData(sessionKey("example"))).toBeNull();
}

test("signing out forgets the account's data, even when the server can't be reached", async () => {
  const device = signedIn({ offline: true });
  await expect(device.run(signOutMutationOptions(device.client, "example"))).rejects.toBeInstanceOf(
    TypeError,
  );
  forgot(device);
});

test("deleting the account forgets the account's data", async () => {
  const deleted = signedIn();
  await deleted.run(deleteAccountMutationOptions(deleted.client, "example"));
  forgot(deleted);
});

test("ending the session, as the product does on a not-signed-in answer, forgets the account's data", () => {
  const device = signedIn();
  endSession(device.queryClient, "example");
  forgot(device);
});

test("a change that fails after the session ended doesn't put the account's data back", async () => {
  const device = signedIn();
  const change = await changeCachedQuery<string[]>(device.queryClient, listsKey, (lists) => [
    ...lists,
    "Trip",
  ]);
  endSession(device.queryClient, "example");
  restoreCachedQuery(device.queryClient, listsKey, change);
  forgot(device);
});

test("a session that ended elsewhere, or belongs to someone else, forgets the account's data", async () => {
  const device = signedIn();
  const observer = new QueryObserver(
    device.queryClient,
    sessionQueryOptions(device.client, "example"),
  );
  const stop = observer.subscribe(() => {});
  await vi.waitFor(() => expect(observer.getCurrentResult().data).not.toBeUndefined());
  expect(device.changes()).toHaveLength(1);
  await device.client.signOut();
  await observer.refetch();
  forgot(device);
  stop();
});

test("signing in to an account forgets what the device held before", async () => {
  const device = signedIn();
  await device.client.signOut();
  await device.run(signInMutationOptions(device.client, "example"), {
    email: "ana@example.com",
    password: localPassword,
  });
  expect(device.changes()).toEqual([]);
  expect(device.queryClient.getQueryData(listsKey)).toBeUndefined();
  expect(device.queryClient.getQueryData(sessionKey("example"))).toMatchObject({
    account: { email: "ana@example.com" },
  });
});
