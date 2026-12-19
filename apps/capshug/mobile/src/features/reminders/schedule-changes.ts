import {
  doseChange,
  legacyImportKey,
  medicineChange,
  sessionQueryOptions,
  timeZoneChange,
  type CapshugClient,
} from "@capshug/client";
import { followChanges } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";

const changes = [doseChange, medicineChange, timeZoneChange, { mutationKey: legacyImportKey }];

export function onScheduleChange(
  client: CapshugClient,
  queryClient: QueryClient,
  refresh: () => void,
  ignoreSource?: object,
) {
  const sessionKey = sessionQueryOptions(client).queryKey;
  return followChanges(queryClient, { changes, sessionKey, ignoreSource }, refresh);
}
