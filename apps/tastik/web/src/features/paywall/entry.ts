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
    const subscription = await queryClient.query({
      ...subscriptionQueryOptions(client),
      staleTime: "static",
    });
    if (subscription.active) return "lists";
    const [lists, invitations, v4ActiveLists] = await Promise.all([
      queryClient.query({ ...listsQueryOptions(client), staleTime: "static" }),
      queryClient.query({ ...receivedInvitationsQueryOptions(client), staleTime: "static" }),
      queryClient.query({ ...v4ActiveListsQueryOptions(client), staleTime: "static" }),
    ]);
    const account = { subscription, lists, invitations, v4ActiveLists };
    if (!opensOnPaywall(account)) return "lists";
    const reached = reachedAccount(tastikOnboarding, await onboarding.saved());
    return opensOnOnboarding(account, reached) ? "onboarding" : "paywall";
  } catch {
    return "lists";
  }
}
