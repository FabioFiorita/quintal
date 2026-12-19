import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import { createDevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { useLists, useSubscription, useSubscriptionManagement } from "@tastik/client";
import type { LocalTastikClient } from "@tastik/client/local";

function useAccountState() {
  return {
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    count: useLists().data?.length,
  };
}

export function tastikDevTools(
  client: () => LocalTastikClient | undefined,
  onboarding: OnboardingOnDevice,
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
        forgetOnboarding: () => onboarding.forget(),
        holdOldPurchase,
        deleteEverything: async () => {
          for (const { id } of await local.listLists()) await local.deleteList(id);
          local.forgetStarterList();
        },
      };
    },
  });
}
