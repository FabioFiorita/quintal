import type { Subscription } from "@quintal/subscriptions/contracts";
import { opensOnOnboarding, opensOnPaywall } from "@tastik/client";
import type { V4ActiveLists, Lists, ReceivedInvitation } from "@tastik/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly v4ActiveLists?: V4ActiveLists | null;
  readonly lists: Lists | undefined;
  readonly invitations: readonly ReceivedInvitation[] | undefined;
  readonly reachedAccount: boolean;
  readonly importing: boolean;
  readonly returning?: boolean;
}

export function newListScreen({
  subscription,
  v4ActiveLists,
  lists,
}: Pick<EntryFacts, "subscription" | "v4ActiveLists" | "lists">) {
  const firstList =
    subscription?.active === false &&
    v4ActiveLists === null &&
    lists?.every((list) => list.role !== "owner") === true;
  return firstList ? "/first-list" : "/new-list";
}

function accountAtEntry({
  subscription,
  lists,
  invitations,
  v4ActiveLists,
}: Pick<EntryFacts, "subscription" | "lists" | "invitations" | "v4ActiveLists">) {
  return subscription && lists && invitations
    ? { subscription, lists, invitations, v4ActiveLists }
    : undefined;
}

export function entry({
  signedIn,
  verified,
  subscription,
  v4ActiveLists,
  lists,
  invitations,
  reachedAccount,
  importing,
  returning = false,
}: EntryFacts) {
  const unconfirmed = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const account =
    ready && !imports
      ? accountAtEntry({ subscription, lists, invitations, v4ActiveLists })
      : undefined;
  const welcomesBack = !signedIn && returning;
  const welcomes =
    !signedIn ||
    (unconfirmed && reachedAccount) ||
    (account !== undefined && opensOnOnboarding(account, reachedAccount));
  const confirmsEmail = unconfirmed && !welcomes;
  const paywall = account !== undefined && !welcomes && opensOnPaywall(account);
  function firstScreen() {
    if (!signedIn) return "/welcome";
    if (confirmsEmail) return "/verify-email";
    if (imports) return "/import";
    if (welcomes) return "/welcome";
    return paywall ? "/subscribe" : "/";
  }
  return {
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    reads: ready && !imports && !welcomes && !paywall,
    imports,
    welcomes,
    welcomesBack,
    firstScreen: firstScreen(),
  } as const;
}
