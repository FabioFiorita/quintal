import { queryOptions, skipToken, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { CapshugApiError } from "../../errors.ts";
import { useCapshugClient } from "../../provider.ts";
import { catalogMedicinesKey } from "./keys.ts";

const catalogChangesDaily = 60 * 60 * 1000;

async function suggestions(client: CapshugClient, name: string, signal: AbortSignal) {
  try {
    return await client.catalogMedicines(name, signal);
  } catch (error) {
    if (error instanceof CapshugApiError && error.body.error === "too_many_searches") {
      return { medicines: [] };
    }
    throw error;
  }
}

export function catalogMedicinesQueryOptions(client: CapshugClient, typed: string) {
  const name = typed.trim();
  return queryOptions({
    queryKey: catalogMedicinesKey(name),
    queryFn: name === "" ? skipToken : ({ signal }) => suggestions(client, name, signal),
    staleTime: catalogChangesDaily,
    retry: false,
    placeholderData: (previous) => (name === "" ? undefined : previous),
  });
}

export function useCatalogMedicines(typed: string) {
  const query = useQuery(catalogMedicinesQueryOptions(useCapshugClient(), typed));
  return query.data?.medicines ?? [];
}
