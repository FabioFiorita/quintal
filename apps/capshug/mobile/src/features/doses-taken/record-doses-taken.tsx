import { takenDoseTimings } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useSavedChanges } from "../../ui/index.ts";

export function RecordDosesTaken() {
  const { analytics } = useIntegrations();
  useSavedChanges((mutationKey, saved) => {
    for (const timing of takenDoseTimings(mutationKey, saved)) {
      analytics.record("dose_taken", { timing: timing === "late" ? "late" : "on_time" });
    }
  });
  return null;
}
