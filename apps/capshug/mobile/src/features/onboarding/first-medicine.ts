import { madeFirstMedicineQueryOptions, useCapshugClient } from "@capshug/client";
import { useKeptOnDevice } from "@quintal/api/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useToday } from "../../ui/index.ts";
import { changeAlert } from "../medicines/change-alert.ts";
import { problemMessage } from "../medicines/problems.ts";
import { useAskForReminders } from "../reminders/permission.ts";

export function useFirstMedicineKept() {
  return useKeptOnDevice(useIntegrations().firstMedicine);
}

export function useMakeFirstMedicine(account: string | undefined, subscribed: boolean) {
  const { firstMedicine, analytics } = useIntegrations();
  const kept = useKeptOnDevice(firstMedicine);
  const client = useCapshugClient();
  const queryClient = useQueryClient();
  const today = useToday();
  const { t } = useLanguage();
  const askForReminders = useAskForReminders();
  useQuery({
    ...madeFirstMedicineQueryOptions(
      client,
      queryClient,
      firstMedicine,
      account ?? "",
      today,
      (medicine) => {
        analytics.record("medicine_added", { created_via: medicine.createdVia });
        void askForReminders([medicine]);
      },
      changeAlert(t, (translate, error) =>
        translate("onboarding.notSaved", { reason: problemMessage(translate, error) }),
      ),
    ),
    enabled: account !== undefined && subscribed && kept != null,
  });
  return kept;
}
