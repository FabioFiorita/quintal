import { useMedicines, useSubscription, useSubscriptionManagement } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { createDevTools } from "@quintal/subscriptions/mobile/dev-tools";
import type { FirstMedicineOnDevice } from "@capshug/client";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";

function useAccountState() {
  return {
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    count: useMedicines().data?.length,
  };
}

export function capshugDevTools(
  client: () => LocalCapshugClient | undefined,
  onboarding: OnboardingOnDevice,
  firstMedicine: FirstMedicineOnDevice,
  holdOldPurchase?: () => Promise<void>,
) {
  return createDevTools({
    useAccountState,
    account: () => {
      const local = client();
      if (!local) return undefined;
      return {
        subscribe: local.subscribe,
        lapse: local.lapse,
        forgetOnboarding: async () => {
          await Promise.all([onboarding.forget(), firstMedicine.forget()]);
        },
        holdOldPurchase,
        deleteEverything: async () => {
          for (const { id } of await local.listMedicines()) await local.deleteMedicine(id);
        },
      };
    },
  });
}
