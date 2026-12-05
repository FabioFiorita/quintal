import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import { createDevTools, type DevSubscriptionState } from "@quintal/subscriptions/mobile/dev-tools";
import { useLists, useSubscription } from "@tastik/client";
import type { LocalTastikClient } from "@tastik/client/local";

function useSubscriptionState(): DevSubscriptionState | undefined {
  const active = useSubscription().data?.active;
  const lists = useLists().data?.length;
  if (active === undefined || lists === undefined) return undefined;
  if (active) return "subscribed";
  return lists === 0 ? "unsubscribed" : "lapsed";
}

export function tastikDevTools(
  client: () => LocalTastikClient | undefined,
  onboarding: OnboardingOnDevice,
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
        deleteEverything: async () => {
          for (const { id } of await local.listLists()) await local.deleteList(id);
        },
      };
    },
  });
}
