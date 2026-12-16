import {
  v4ActiveListsQueryOptions,
  listsQueryOptions,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
  tastikOnboarding,
  useTastikClient,
} from "@tastik/client";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { entryDecision, firstAnswerPending, useLanguage } from "../../ui/index.ts";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { useSavedOnboarding } from "../onboarding/device.ts";
import { useTastikImport } from "../import/offer.ts";
import { entry } from "./entry.ts";

type Entry = ReturnType<typeof entry>;

const { KeepEntry, useEntry } = entryDecision<Entry>();
export { useEntry };

export function EntryGate({
  signedIn,
  verified,
  children,
}: {
  signedIn: boolean;
  verified: boolean;
  children: (opens: Entry) => ReactNode;
}) {
  const { t } = useLanguage();
  const client = useTastikClient();
  const ready = signedIn && verified;
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const unsubscribed = ready && subscription.data?.active === false;
  const active = useQuery({ ...v4ActiveListsQueryOptions(client), enabled: unsubscribed });
  const lists = useQuery({ ...listsQueryOptions(client), enabled: unsubscribed });
  const invitations = useQuery({
    ...receivedInvitationsQueryOptions(client),
    enabled: unsubscribed,
  });
  const saved = useSavedOnboarding();
  const oldLists = useTastikImport({ enabled: ready });
  const onImport = usePathname() === "/import";
  const checking =
    saved === undefined ||
    oldLists.checking ||
    (unsubscribed
      ? firstAnswerPending(active) || firstAnswerPending(lists) || firstAnswerPending(invitations)
      : firstAnswerPending(subscription));
  const decided = checking
    ? undefined
    : entry({
        signedIn,
        verified,
        subscription: subscription.data,
        lists: lists.data,
        v4ActiveLists: active.data,
        invitations: invitations.data,
        reachedAccount: reachedAccount(tastikOnboarding, saved ?? null),
        importing: oldLists.offer.opens !== null,
        returning: oldLists.oldDataOnPhone === true,
      });
  return (
    <KeepEntry decided={decided} hold={(last) => onImport && !last.imports} label={t("app.title")}>
      {children}
    </KeepEntry>
  );
}
