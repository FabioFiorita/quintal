import { reachedAccount } from "@quintal/onboarding/contracts";
import {
  listsQueryOptions,
  opensOnOnboarding,
  opensOnPaywall,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
  tastikOnboarding,
  v4ActiveListsQueryOptions,
} from "@tastik/client";
import type { TastikServices } from "../../app.tsx";

export async function unconfirmedScreen({
  onboarding,
}: Pick<TastikServices, "onboarding">): Promise<"onboarding" | "verify_email"> {
  return reachedAccount(tastikOnboarding, await onboarding.saved()) ? "onboarding" : "verify_email";
}

export async function firstScreen({
  client,
  queryClient,
  onboarding,
}: TastikServices): Promise<"lists" | "paywall" | "onboarding"> {
  try {
    const subscription = await queryClient.ensureQueryData(subscriptionQueryOptions(client));
    if (subscription.active) return "lists";
    const [lists, invitations, v4ActiveLists] = await Promise.all([
      queryClient.ensureQueryData(listsQueryOptions(client)),
      queryClient.ensureQueryData(receivedInvitationsQueryOptions(client)),
      queryClient.ensureQueryData(v4ActiveListsQueryOptions(client)),
    ]);
    const account = { subscription, lists, invitations, v4ActiveLists };
    if (!opensOnPaywall(account)) return "lists";
    const reached = reachedAccount(tastikOnboarding, await onboarding.saved());
    return opensOnOnboarding(account, reached) ? "onboarding" : "paywall";
  } catch {
    return "lists";
  }
}
