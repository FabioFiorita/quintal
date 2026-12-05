import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { legacyImportKey } from "./keys.ts";

export function legacyImportReceiptQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: legacyImportKey,
    queryFn: ({ signal }) => client.legacyImportReceipt(signal),
  });
}

export function useLegacyImportReceipt() {
  return useQuery(legacyImportReceiptQueryOptions(useCapshugClient()));
}
