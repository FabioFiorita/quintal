import { keptUntilSignOut, sendOnce } from "@quintal/onboarding/client";
import { createStarterListSchema, summaryOf, type CreateStarterList } from "@tastik/contracts";
import {
  settleCachedQuery,
  startCachedChange,
  type DeviceStorage,
  type KeptOnDevice,
} from "@quintal/api/client";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { refusedWith } from "../../product.ts";
import { tastikOnboarding } from "./flow.ts";
import { listKey, settleCachedLists, withListAdded } from "../lists/keys.ts";

export type StarterListOnDevice = KeptOnDevice<CreateStarterList>;

export type FirstRunOnDevice = ReturnType<typeof firstRunOnDevice>;

export function firstRunOnDevice(storage: DeviceStorage) {
  return keptUntilSignOut(storage, ({ journey, value }) => ({
    onboarding: journey(tastikOnboarding),
    starterList: value("onboarding.tastik_first_run.starter_list", createStarterListSchema),
  }));
}

export function makeSavedStarterList(client: TastikClient, device: StarterListOnDevice) {
  return sendOnce({
    device,
    send: (saved) => client.createStarterList(saved),
    madeElsewhere: (error) => refusedWith(error, "starter_list_made", "id_taken"),
    neverMade: (error) =>
      refusedWith(error, "invalid_input", "item_kind_not_allowed", "item_limit_reached"),
  });
}

export function madeStarterListQueryOptions(
  client: TastikClient,
  queryClient: QueryClient,
  device: StarterListOnDevice,
  accountId: string,
) {
  return queryOptions({
    queryKey: ["tastik", "starter-list", accountId],
    queryFn: async () => {
      const started = startCachedChange(queryClient);
      const list = await makeSavedStarterList(client, device);
      if (list === undefined) return null;
      settleCachedQuery(queryClient, listKey(list.id), started, list);
      settleCachedLists(queryClient, started, withListAdded(summaryOf(list)));
      return list;
    },
    staleTime: Infinity,
    retry: false,
  });
}
