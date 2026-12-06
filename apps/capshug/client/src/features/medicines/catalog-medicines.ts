import { queryOptions, skipToken, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { catalogMedicinesKey } from "./keys.ts";

const catalogChangesDaily = 60 * 60 * 1000;

export function catalogMedicinesQueryOptions(client: CapshugClient, typed: string) {
  const name = typed.trim();
  return queryOptions({
    queryKey: catalogMedicinesKey(name),
    queryFn: name === "" ? skipToken : ({ signal }) => client.catalogMedicines(name, signal),
    staleTime: catalogChangesDaily,
    retry: false,
    placeholderData: (previous) => (name === "" ? undefined : previous),
  });
}

export function useCatalogMedicines(typed: string) {
  const query = useQuery(catalogMedicinesQueryOptions(useCapshugClient(), typed));
  return query.data?.medicines ?? [];
}
