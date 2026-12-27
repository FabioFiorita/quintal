import { takenDoseTimings } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useSavedChanges } from "../../ui/index.ts";

export const takenFromNotification = { via: "notification" } as const;

export function RecordDosesTaken() {
  const { analytics } = useIntegrations();
  useSavedChanges((mutationKey, saved, meta) => {
    const via = meta?.via === takenFromNotification.via ? "notification" : "app";
    for (const timing of takenDoseTimings(mutationKey, saved)) {
      analytics.record("dose_taken", { timing: timing === "late" ? "late" : "on_time", via });
    }
  });
  return null;
}
