import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { listsQueryOptions } from "../lists/lists.ts";
import { sessionQueryOptions } from "./session.ts";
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
