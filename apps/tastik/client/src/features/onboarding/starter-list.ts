import type { DeviceStorage } from "@quintal/onboarding/client";
import {
  createStarterListSchema,
  type CreateStarterList,
  type ListDetail,
} from "@tastik/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { TastikApiError } from "../../errors.ts";
import { listKey, settleCachedLists, summaryOf, withListAdded } from "../lists/keys.ts";

const key = "onboarding.tastik_first_run.starter_list";

export interface StarterListOnDevice {
  saved(): Promise<CreateStarterList | null>;
  save(list: CreateStarterList): Promise<void>;
  forget(): Promise<void>;
}

export function starterListOnDevice(storage: DeviceStorage): StarterListOnDevice {
  return {
    async saved() {
      try {
        const text = await storage.getItem(key);
        if (text === null) return null;
        const read: unknown = JSON.parse(text);
        return createStarterListSchema.safeParse(read).success ? (read as CreateStarterList) : null;
      } catch {
        return null;
      }
    },
    async save(list) {
      createStarterListSchema.parse(list);
      await storage.setItem(key, JSON.stringify(list));
    },
    async forget() {
      await storage.removeItem(key);
    },
  };
}

const madeElsewhere = new Set(["starter_list_made", "id_taken"]);
const neverMade = new Set(["invalid_input", "item_kind_not_allowed", "item_limit_reached"]);

function triesAgain(error: unknown) {
  return !(error instanceof TastikApiError && neverMade.has(error.body.error));
}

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
    retry: (failures, error) => triesAgain(error) && failures < 2,
  });
}
