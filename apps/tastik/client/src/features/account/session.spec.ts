import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { localPassword } from "@quintal/auth/client/local";
import { listsQueryOptions } from "../lists/lists.ts";
import { deleteAccountMutationOptions } from "./delete-account.ts";
import { sessionQueryOptions } from "./session.ts";
import { signInMutationOptions } from "./sign-in.ts";
import { signOutMutationOptions } from "./sign-out.ts";

test("signing out forgets the previous account's lists and session", async () => {
  const queryClient = new QueryClient();
  const client = createLocalTastikClient({ lists: [{ name: "Packing", kind: "simple" }] });
  await queryClient.fetchQuery(listsQueryOptions(client));
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient
    .getMutationCache()
    .build(queryClient, signOutMutationOptions(client))
    .execute(undefined);
  expect(queryClient.getQueryData(listsQueryOptions(client).queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).toBeNull();
  queryClient.clear();
});

test("a screen watching the session sees signing out and signing back in", async () => {
  const queryClient = new QueryClient();
  const client = createLocalTastikClient({ account: "ana@example.com" });
  const observer = new QueryObserver(queryClient, sessionQueryOptions(client));
  const stop = observer.subscribe(() => {});
  await vi.waitFor(() => expect(observer.getCurrentResult().data).not.toBeUndefined());

  const mutations = queryClient.getMutationCache();
  await mutations.build(queryClient, signOutMutationOptions(client)).execute(undefined);
  expect(observer.getCurrentResult().data).toBeNull();

  await mutations.build(queryClient, signInMutationOptions(client)).execute({
    email: "ana@example.com",
    password: localPassword,
  });
  expect(observer.getCurrentResult().data).toEqual({
    account: {
      id: "local-1",
      email: "ana@example.com",
      name: "",
      emailVerified: true,
      twoFactorEnabled: false,
    },
  });
  stop();
  queryClient.clear();
});

test("deleting the account leaves the screens signed out with nothing cached", async () => {
  const queryClient = new QueryClient();
  const client = createLocalTastikClient({ lists: [{ name: "Packing", kind: "simple" }] });
  await queryClient.fetchQuery(listsQueryOptions(client));
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient
    .getMutationCache()
    .build(queryClient, deleteAccountMutationOptions(client))
    .execute(undefined);
  expect(queryClient.getQueryData(listsQueryOptions(client).queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).toBeNull();
  queryClient.clear();
});
