import { changeCachedQuery, restoreCachedQuery } from "@quintal/api/client";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import type { AccountProduct } from "./account.ts";
import { localAccount, localAuthenticatorCode, localPassword } from "./adapters/local.ts";
import { changeNameMutationOptions } from "./change-name.ts";
import { deleteAccountMutationOptions } from "./delete-account.ts";
import { endSession, sessionKey, sessionQueryOptions, type AccountScope } from "./session.ts";
import { signInMutationOptions } from "./sign-in.ts";
import { signOutEverywhereMutationOptions } from "./sign-out-everywhere.ts";
import { signOutMutationOptions } from "./sign-out.ts";
import { confirmTwoFactorMutationOptions, setUpTwoFactorMutationOptions } from "./two-factor.ts";

const product: AccountProduct & { origin: string } = {
  name: "Example",
  origin: "http://example.local",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, code) => Object.assign(new Error(code), { status, code }),
    malformed: (status) => new Error(`Malformed HTTP ${status}`),
  },
};

const listsKey = ["example", "lists"] as const;

function signedIn({ offline = false } = {}) {
  const queryClient = new QueryClient();
  const changes: string[] = [];
  const scope: AccountScope<"example"> = {
    prefix: "example",
    onAccountChange: () => changes.push("forgotten"),
  };
  const client = localAccount({ account: "ana@example.com" }, product, async (operation) => {
    if (offline && operation === "signOut") throw new TypeError("Failed to fetch");
  }).methods;
  queryClient.setQueryData(listsKey, ["Packing"]);
  queryClient.setQueryData(["other", "lists"], ["Kept"]);
  const run = (options: object, variables?: unknown) =>
    queryClient.getMutationCache().build(queryClient, options).execute(variables);
  return { queryClient, changes, scope, client, run };
}

function forgot({ queryClient, changes }: ReturnType<typeof signedIn>) {
  expect(changes).toEqual(["forgotten"]);
  expect(queryClient.getQueryData(listsKey)).toBeUndefined();
  expect(queryClient.getQueryData(["other", "lists"])).toEqual(["Kept"]);
  expect(queryClient.getQueryData(sessionKey("example"))).toBeNull();
}

test("signing out forgets the account's data, even when the server can't be reached", async () => {
  const device = signedIn({ offline: true });
  await expect(
    device.run(signOutMutationOptions(device.client, device.scope)),
  ).rejects.toBeInstanceOf(TypeError);
  forgot(device);
});

test("signing out everywhere and deleting the account forget the account's data", async () => {
  const everywhere = signedIn();
  await everywhere.run(signOutEverywhereMutationOptions(everywhere.client, everywhere.scope));
  forgot(everywhere);
  const deleted = signedIn();
  await deleted.run(deleteAccountMutationOptions(deleted.client, deleted.scope));
  forgot(deleted);
});

test("ending the session, as the product does on a not-signed-in answer, forgets the account's data", () => {
  const device = signedIn();
  endSession(device.queryClient, device.scope);
  forgot(device);
});

test("a change that fails after the session ended doesn't put the account's data back", async () => {
  const device = signedIn();
  const change = await changeCachedQuery<string[]>(device.queryClient, listsKey, (lists) => [
    ...lists,
    "Trip",
  ]);
  endSession(device.queryClient, device.scope);
  restoreCachedQuery(device.queryClient, listsKey, change);
  forgot(device);
});

test("a session that ended elsewhere, or belongs to someone else, forgets the account's data", async () => {
  const device = signedIn();
  const observer = new QueryObserver(
    device.queryClient,
    sessionQueryOptions(device.client, device.scope),
  );
  const stop = observer.subscribe(() => {});
  await vi.waitFor(() => expect(observer.getCurrentResult().data).not.toBeUndefined());
  expect(device.changes).toEqual([]);
  await device.client.signOut();
  await observer.refetch();
  forgot(device);
  stop();
});

test("signing in to an account forgets what the device held before", async () => {
  const device = signedIn();
  await device.client.signOut();
  await device.run(signInMutationOptions(device.client, device.scope), {
    email: "ana@example.com",
    password: localPassword,
  });
  expect(device.changes).toEqual(["forgotten"]);
  expect(device.queryClient.getQueryData(listsKey)).toBeUndefined();
  expect(device.queryClient.getQueryData(sessionKey("example"))).toMatchObject({
    account: { email: "ana@example.com" },
  });
});

test("a name change or two-step sign-in the server accepts shows on the signed-in session", async () => {
  const device = signedIn();
  await device.run(changeNameMutationOptions(device.client, device.scope), { name: "Ana" });
  expect(device.queryClient.getQueryData(sessionKey("example"))).toMatchObject({
    account: { name: "Ana" },
  });
  await device.run(setUpTwoFactorMutationOptions(device.client), { password: localPassword });
  await device.run(confirmTwoFactorMutationOptions(device.client, device.scope), {
    code: localAuthenticatorCode,
  });
  expect(device.queryClient.getQueryData(sessionKey("example"))).toMatchObject({
    account: { name: "Ana", twoFactorEnabled: true },
  });
  expect(device.changes).toEqual([]);
});
