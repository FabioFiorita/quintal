import {
  listsQueryOptions,
  opensOnPaywall,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
} from "@tastik/client";
import type { TastikServices } from "../../app.tsx";

export async function firstScreen({
  client,
  queryClient,
  onboarding,
}: TastikServices): Promise<"lists" | "paywall" | "onboarding"> {
  try {
    const subscription = await queryClient.ensureQueryData(subscriptionQueryOptions(client));
    if (subscription.active) return "lists";
    const [lists, invitations] = await Promise.all([
      queryClient.ensureQueryData(listsQueryOptions(client)),
      queryClient.ensureQueryData(receivedInvitationsQueryOptions(client)),
    ]);
    if (!opensOnPaywall({ subscription, lists, invitations })) return "lists";
    return (await onboarding.finished()) ? "paywall" : "onboarding";
  } catch {
    return "lists";
  }
}
