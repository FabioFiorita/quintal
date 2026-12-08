import { madeFirstMedicineQueryOptions, useCapshugClient } from "@capshug/client";
import { useKeptOnDevice } from "@quintal/onboarding/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";
import { useToday, useWhenReady } from "../../ui/index.ts";
import { useAskForReminders } from "../reminders/permission.ts";

export function useFirstMedicineKept() {
  return useKeptOnDevice(useIntegrations().firstMedicine);
}

export function useFirstMedicineName() {
  return useFirstMedicineKept()?.name;
}

const welcomed = new Set<string>();

export function useMakeFirstMedicine(account: string | undefined, subscribed: boolean) {
  const { firstMedicine, analytics } = useIntegrations();
  const kept = useKeptOnDevice(firstMedicine);
  const client = useCapshugClient();
  const queryClient = useQueryClient();
  const today = useToday();
  const askForReminders = useAskForReminders();
  const made = useQuery({
    ...madeFirstMedicineQueryOptions(client, queryClient, firstMedicine, account ?? "", today),
    enabled: account !== undefined && subscribed && kept != null,
  });
  const medicine = made.data ?? undefined;
  useWhenReady(medicine && !welcomed.has(medicine.id) ? medicine.id : undefined, (id) => {
    if (medicine === undefined) return;
    welcomed.add(id);
    analytics.medicineAdded({ created_via: medicine.createdVia });
    void askForReminders(medicine.schedules);
  });
  return kept;
}
