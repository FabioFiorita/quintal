import { madeFirstMedicineQueryOptions, useCapshugClient } from "@capshug/client";
import { useKeptOnDevice } from "@quintal/onboarding/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";
import { useToday } from "../../ui/index.ts";
import { useAskForReminders } from "../reminders/permission.ts";

export function useFirstMedicineKept() {
  return useKeptOnDevice(useIntegrations().firstMedicine);
}

export function useFirstMedicineName() {
  return useFirstMedicineKept()?.name;
}

export function useMakeFirstMedicine(account: string | undefined, subscribed: boolean) {
  const { firstMedicine, analytics } = useIntegrations();
  const kept = useKeptOnDevice(firstMedicine);
  const client = useCapshugClient();
  const queryClient = useQueryClient();
  const today = useToday();
  const askForReminders = useAskForReminders();
  useQuery({
    ...madeFirstMedicineQueryOptions(
      client,
      queryClient,
      firstMedicine,
      account ?? "",
      today,
      (medicine) => {
        analytics.medicineAdded({ created_via: medicine.createdVia });
        void askForReminders([medicine]);
      },
    ),
    enabled: account !== undefined && subscribed && kept != null,
  });
  return kept;
}
