import {
  doseChange,
  legacyImportKey,
  medicineChange,
  sessionQueryOptions,
  timeZoneChange,
  type CapshugClient,
} from "@capshug/client";
import { matchMutation, matchQuery, type QueryClient } from "@tanstack/react-query";

const scheduleChanges = [
  doseChange,
  medicineChange,
  timeZoneChange,
  { mutationKey: legacyImportKey },
];

export function onScheduleChange(
  client: CapshugClient,
  queryClient: QueryClient,
  refresh: () => void,
  ignoreSource?: object,
) {
  const stopMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== "updated") return;
    if (event.action.type !== "success" && event.action.type !== "error") return;
    if (ignoreSource && event.mutation.meta === ignoreSource) return;
    if (scheduleChanges.some((change) => matchMutation(change, event.mutation))) refresh();
  });

  const { queryKey } = sessionQueryOptions(client);
  function accountId() {
    const session = queryClient.getQueryData(queryKey);
    return session && session.account.id;
  }
  let previous = accountId();
  const stopSession = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    if (!matchQuery({ queryKey, exact: true }, event.query)) return;
    const current = accountId();
    if (current === previous) return;
    previous = current;
    refresh();
  });

  return () => {
    stopMutations();
    stopSession();
  };
}
