import { keptUntilSignOut } from "@quintal/onboarding/client";
import {
  createStarterListSchema,
  type CreateStarterList,
  type ListDetail,
} from "@tastik/contracts";
import {
  settleCachedQuery,
  startCachedChange,
  type DeviceStorage,
  type KeptOnDevice,
} from "@quintal/api/client";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { TastikApiError } from "../../product.ts";
import { tastikOnboarding } from "./flow.ts";
import { listKey, settleCachedLists, summaryOf, withListAdded } from "../lists/keys.ts";

export type StarterListOnDevice = KeptOnDevice<CreateStarterList>;

export type FirstRunOnDevice = ReturnType<typeof firstRunOnDevice>;

export function firstRunOnDevice(storage: DeviceStorage) {
  return keptUntilSignOut(storage, ({ journey, value }) => ({
    onboarding: journey(tastikOnboarding),
    starterList: value("onboarding.tastik_first_run.starter_list", createStarterListSchema),
  }));
}

const madeElsewhere = new Set(["starter_list_made", "id_taken"]);
const neverMade = new Set(["invalid_input", "item_kind_not_allowed", "item_limit_reached"]);

export async function makeSavedStarterList(
  client: TastikClient,
  device: StarterListOnDevice,
): Promise<ListDetail | undefined> {
  const saved = await device.saved();
  if (saved === null) return undefined;
  try {
    const list = await client.createStarterList(saved);
    await device.forget();
    return list;
  } catch (error) {
    if (error instanceof TastikApiError && madeElsewhere.has(error.body.error)) {
      await device.forget();
      return undefined;
    }
    if (error instanceof TastikApiError && neverMade.has(error.body.error)) await device.forget();
    throw error;
  }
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
