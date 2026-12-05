import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { listsQueryOptions } from "../lists/lists.ts";
import { refreshSubscriptionMutationOptions, subscriptionQueryOptions } from "./subscription.ts";

test("after a purchase, refreshing the subscription marks the account subscribed and reloads the lists", async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createLocalTastikClient({
    subscribed: false,
    lists: [{ name: "Packing", kind: "simple" }],
  });
  const lists = listsQueryOptions(client);
  const screen = new QueryObserver(queryClient, lists);
  const stop = screen.subscribe(() => {});
  await vi.waitFor(() => expect(screen.getCurrentResult().data).toHaveLength(1));
  const loads = queryClient.getQueryState(lists.queryKey)?.dataUpdateCount ?? 0;

  client.subscribe();
  await queryClient
    .getMutationCache()
    .build(queryClient, refreshSubscriptionMutationOptions(client))
    .execute(undefined);

  expect(queryClient.getQueryData(subscriptionQueryOptions(client).queryKey)).toEqual({
    active: true,
    expiresAt: null,
  });
  await vi.waitFor(() =>
    expect(queryClient.getQueryState(lists.queryKey)?.dataUpdateCount).toBe(loads + 1),
  );
  stop();
  queryClient.clear();
});
