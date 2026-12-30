import type { Medicines } from "@capshug/contracts";
import { changesSending, restoreCachedQuery, type CachedChange } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import {
  achievementsKey,
  daysKey,
  doseChange,
  historiesKey,
  medicineChange,
  medicinesKey,
  reportsKey,
} from "./keys.ts";

export function changesInFlight(queryClient: QueryClient) {
  return (
    changesSending(queryClient, doseChange.mutationKey) +
    changesSending(queryClient, medicineChange.mutationKey)
  );
}

export function reloadUnlessChanging(queryClient: QueryClient) {
  const reloads = () => changesInFlight(queryClient) === 0;
  for (const queryKey of [daysKey, medicinesKey]) {
    queryClient.setQueryDefaults(queryKey, {
      refetchOnMount: reloads,
      refetchOnWindowFocus: reloads,
      refetchOnReconnect: reloads,
    });
  }
}

export function restoreMedicines(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
) {
  if (changesInFlight(queryClient) > 1) return;
  restoreCachedQuery(queryClient, medicinesKey, before);
}

export function refreshMedicinesAndDays(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: medicinesKey }),
    queryClient.invalidateQueries({ queryKey: daysKey }),
    queryClient.invalidateQueries({ queryKey: historiesKey }),
    queryClient.invalidateQueries({ queryKey: reportsKey }),
    queryClient.invalidateQueries({ queryKey: achievementsKey }),
  ]);
}

export function refreshAfterChangesElsewhere(queryClient: QueryClient) {
  if (changesInFlight(queryClient) > 0) return;
  return refreshMedicinesAndDays(queryClient);
}

export const reloadsWhenSettled = {
  onSettled: async (
    _changes: unknown,
    _error: unknown,
    _variables: unknown,
    _before: unknown,
    { client }: { client: QueryClient },
  ) => {
    if (changesInFlight(client) <= 1) await refreshMedicinesAndDays(client);
  },
};
