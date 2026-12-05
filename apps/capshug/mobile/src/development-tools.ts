import { useMedicines, useSubscription } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { createDevTools, type DevSubscriptionState } from "@quintal/subscriptions/mobile/dev-tools";
import type { FirstRun } from "./integrations/first-run/first-run.ts";

function useSubscriptionState(): DevSubscriptionState | undefined {
  const active = useSubscription().data?.active;
  const medicines = useMedicines().data?.length;
  if (active === undefined || medicines === undefined) return undefined;
  if (active) return "subscribed";
  return medicines === 0 ? "unsubscribed" : "lapsed";
}

export function capshugDevTools(client: () => LocalCapshugClient | undefined, firstRun: FirstRun) {
  return createDevTools({
    useSubscriptionState,
    account: () => {
      const local = client();
      if (!local) return undefined;
      return {
        subscribe: local.subscribe,
        lapse: local.lapse,
        forgetOnboarding: () => firstRun.forget(),
        deleteEverything: async () => {
          for (const { id } of await local.listMedicines()) await local.deleteMedicine(id);
        },
      };
    },
  });
}
