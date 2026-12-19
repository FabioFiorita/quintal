import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import { createDevTools, devSubscriptionState } from "@quintal/subscriptions/mobile/dev-tools";
import { useLists, useSubscription, useSubscriptionManagement } from "@tastik/client";
import type { LocalTastikClient } from "@tastik/client/local";

function useSubscriptionState() {
  const count = useLists().data?.length;
  return devSubscriptionState({
    subscription: useSubscription().data,
    management: useSubscriptionManagement().data,
    empty: count === undefined ? undefined : count === 0,
  });
}

export function tastikDevTools(
  client: () => LocalTastikClient | undefined,
  onboarding: OnboardingOnDevice,
  holdOldPurchase?: () => Promise<void>,
) {
  return createDevTools({
    useSubscriptionState,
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
