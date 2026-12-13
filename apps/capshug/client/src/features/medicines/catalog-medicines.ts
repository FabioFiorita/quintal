import { queryOptions, skipToken, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { CapshugApiError } from "../../errors.ts";
import { useCapshugClient } from "../../provider.ts";
import { catalogMedicinesKey } from "./keys.ts";

const catalogChangesDaily = 60 * 60 * 1000;

async function suggestions(
  client: CapshugClient,
  name: string,
  signal: AbortSignal,
  region: string,
) {
  try {
    return await client.catalogMedicines(name, signal, region);
  } catch (error) {
    if (error instanceof CapshugApiError && error.body.error === "too_many_searches") {
      return { medicines: [] };
    }
    throw error;
  }
}

export function catalogMedicinesQueryOptions(client: CapshugClient, typed: string, region = "BR") {
  const name = region === "BR" || region === "US" ? typed.trim() : "";
  return queryOptions({
    queryKey: catalogMedicinesKey(name, region),
    queryFn: name === "" ? skipToken : ({ signal }) => suggestions(client, name, signal, region),
    staleTime: catalogChangesDaily,
    retry: false,
    placeholderData: (previous, query) =>
      name && query?.queryKey[2] === region ? previous : undefined,
  });
}

export function useCatalogMedicines(typed: string, region = "BR") {
  const query = useQuery(catalogMedicinesQueryOptions(useCapshugClient(), typed, region));
  return query.data?.medicines ?? [];
}
