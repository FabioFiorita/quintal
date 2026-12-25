import { addedMedicineVia } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useSavedChanges } from "../../ui/index.ts";

export function RecordMedicineAdded() {
  const { analytics } = useIntegrations();
  useSavedChanges((mutationKey, saved) => {
    const via = addedMedicineVia(mutationKey, saved);
    if (via !== null) analytics.record("medicine_added", { created_via: via });
  });
  return null;
}
