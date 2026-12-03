import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { listsQueryOptions } from "../lists/lists.ts";
import { refreshSubscriptionMutationOptions } from "./refresh-subscription.ts";
import { subscriptionQueryOptions } from "./subscription.ts";

test("after a purchase, refreshing the subscription reopens the lists behind the paywall", async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createLocalTastikClient({
    subscribed: false,
    lists: [{ name: "Packing", kind: "simple" }],
  });
  const lists = listsQueryOptions(client);
  const screen = new QueryObserver(queryClient, lists);
  const stop = screen.subscribe(() => {});
  await vi.waitFor(() =>
    expect(screen.getCurrentResult().error).toMatchObject({
      body: { error: "subscription_required" },
    }),
  );

  client.subscribe();
  await queryClient
    .getMutationCache()
    .build(queryClient, refreshSubscriptionMutationOptions(client))
    .execute(undefined);

  expect(queryClient.getQueryData(subscriptionQueryOptions(client).queryKey)).toEqual({
    active: true,
    expiresAt: null,
  });
  await vi.waitFor(() => expect(screen.getCurrentResult().data).toHaveLength(1));
  stop();
  queryClient.clear();
});
