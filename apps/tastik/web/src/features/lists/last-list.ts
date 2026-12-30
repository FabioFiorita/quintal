import {
  hideCachedList,
  isListGone,
  listQueryOptions,
  onListGone,
  preferencesQueryOptions,
  updatePreferencesMutationOptions,
} from "@tastik/client";
import { sendChange } from "@quintal/api/client";
import { onlineManager } from "@tanstack/react-query";
import type { TastikServices } from "../../app.tsx";

type Services = Pick<TastikServices, "client" | "queryClient">;

function saveLastList({ client, queryClient }: Services, lastListId: string | null) {
  void sendChange(queryClient, updatePreferencesMutationOptions(client), { lastListId }).catch(
    () => undefined,
  );
}

async function canReopen({ client, queryClient }: Services, listId: string) {
  const list = listQueryOptions(client, listId);
  const kept = queryClient.getQueryData(list.queryKey) !== undefined;
  if (!onlineManager.isOnline()) return kept;
  try {
    await queryClient.query({ ...list, retry: false });
    return true;
  } catch (error) {
    if (!isListGone(error)) return kept;
    await hideCachedList(queryClient, listId);
    return false;
  }
}

export async function listToReopen(services: Services) {
  const { client, queryClient } = services;
  try {
    const { lastListId } = await queryClient.query({
      ...preferencesQueryOptions(client),
      staleTime: "static",
    });
    if (lastListId === null) return undefined;
    return (await canReopen(services, lastListId)) ? lastListId : undefined;
  } catch {
    return undefined;
  }
}

export function rememberOpenList(services: Services, listId: string) {
  const preferences = preferencesQueryOptions(services.client);
  if (services.queryClient.getQueryData(preferences.queryKey)?.lastListId === listId) return;
  saveLastList(services, listId);
}

export function forgetLastListOnceGone(services: Services) {
  const preferences = preferencesQueryOptions(services.client);
  onListGone(services.queryClient, (listId) => {
    const saved = services.queryClient.getQueryData(preferences.queryKey);
    if (saved === undefined || saved.lastListId === listId) saveLastList(services, null);
  });
}
