import { listsQueryOptions, opensOnPaywall, subscriptionQueryOptions } from "@tastik/client";
import type { TastikServices } from "../../app.tsx";

export async function startsOnPaywall({ client, queryClient }: TastikServices) {
  try {
    const subscription = await queryClient.ensureQueryData(subscriptionQueryOptions(client));
    if (subscription.active) return false;
    const lists = await queryClient.ensureQueryData(listsQueryOptions(client));
    return opensOnPaywall(subscription, lists);
  } catch {
    return false;
  }
}
