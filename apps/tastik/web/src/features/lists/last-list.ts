import {
  listQueryOptions,
  preferencesQueryOptions,
  updatePreferencesMutationOptions,
} from "@tastik/client";
import { MutationObserver } from "@tanstack/react-query";
import type { TastikServices } from "../../app.tsx";

export async function listToReopen({ client, queryClient }: TastikServices) {
  try {
    const { lastListId } = await queryClient.ensureQueryData(preferencesQueryOptions(client));
    if (lastListId === null) return undefined;
    await queryClient.ensureQueryData(listQueryOptions(client, lastListId));
    return lastListId;
  } catch {
    return undefined;
  }
}

export function rememberOpenList({ client, queryClient }: TastikServices, listId: string) {
  const preferences = preferencesQueryOptions(client);
  if (queryClient.getQueryData(preferences.queryKey)?.lastListId === listId) return;
  void new MutationObserver(queryClient, updatePreferencesMutationOptions(client))
    .mutate({ lastListId: listId })
    .catch(() => undefined);
}
