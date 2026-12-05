import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { asNeeded } from "../medicines/adapters/testing.ts";
import { medicinesQueryOptions } from "../medicines/medicines.ts";
import { refreshSubscriptionMutationOptions, subscriptionQueryOptions } from "./subscription.ts";

test("after a purchase, refreshing the subscription marks the account subscribed and reloads the medicines", async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  await client.createMedicine({
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });
  client.lapse();
  const medicines = medicinesQueryOptions(client);
  const screen = new QueryObserver(queryClient, medicines);
  const stop = screen.subscribe(() => {});
  await vi.waitFor(() => expect(screen.getCurrentResult().data).toHaveLength(1));
  const loads = queryClient.getQueryState(medicines.queryKey)?.dataUpdateCount ?? 0;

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
    expect(queryClient.getQueryState(medicines.queryKey)?.dataUpdateCount).toBe(loads + 1),
  );
  stop();
  queryClient.clear();
});
