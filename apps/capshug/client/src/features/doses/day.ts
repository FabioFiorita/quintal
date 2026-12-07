import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { historiesKey } from "../history/keys.ts";
import { medicinesKey } from "../medicines/keys.ts";
import { reportsKey } from "../reports/keys.ts";
import { dayKey } from "./keys.ts";

async function dayInPhoneTimeZone(
  client: CapshugClient,
  queryClient: QueryClient,
  date: string,
  signal: AbortSignal,
) {
  const day = await client.day(date, signal);
  const timeZone = client.timeZone();
  if (day.timeZone === null || day.timeZone === timeZone) return day;
  try {
    await client.followTimeZone({ timeZone });
  } catch {
    return day;
  }
  await Promise.all(
    [medicinesKey, historiesKey, reportsKey].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
  return client.day(date, signal);
}

export function dayQueryOptions(client: CapshugClient, date: string) {
  return queryOptions({
    queryKey: dayKey(date),
    queryFn: ({ signal, client: queryClient }) =>
      dayInPhoneTimeZone(client, queryClient, date, signal),
  });
}

export function useDay(date: string) {
  return useQuery(dayQueryOptions(useCapshugClient(), date));
}
