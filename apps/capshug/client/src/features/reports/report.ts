import type { ReportQuery } from "@capshug/contracts";
import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { reportKey } from "./keys.ts";

export function reportQueryOptions(client: CapshugClient, query: ReportQuery) {
  return queryOptions({
    queryKey: reportKey(query),
    queryFn: ({ signal }) => client.report(query, signal),
  });
}

export function useReport(query: ReportQuery) {
  return useQuery(reportQueryOptions(useCapshugClient(), query));
}
