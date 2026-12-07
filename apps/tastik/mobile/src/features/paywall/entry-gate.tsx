import {
  listsQueryOptions,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
  useTastikClient,
} from "@tastik/client";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Loading, useLanguage } from "../../ui/index.ts";
import { useTastikImport } from "../import/offer.ts";
import { useOnboardedOnDevice } from "../onboarding/device.ts";
import { entry } from "./entry.ts";

function firstAnswerPending({ isPending, fetchStatus, isFetched }: UseQueryResult) {
  return isPending && fetchStatus === "fetching" && !isFetched;
}

export function EntryGate({
  signedIn,
  verified,
  children,
}: {
  signedIn: boolean;
  verified: boolean;
  children: (opens: ReturnType<typeof entry>) => ReactNode;
}) {
  const { t } = useLanguage();
  const client = useTastikClient();
  const ready = signedIn && verified;
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const unsubscribed = ready && subscription.data?.active === false;
  const lists = useQuery({ ...listsQueryOptions(client), enabled: unsubscribed });
  const invitations = useQuery({
    ...receivedInvitationsQueryOptions(client),
    enabled: unsubscribed,
  });
  const onboarded = useOnboardedOnDevice();
  const oldLists = useTastikImport({ enabled: ready });
  const checking =
    oldLists.checking ||
    (unsubscribed
      ? onboarded.isPending || firstAnswerPending(lists) || firstAnswerPending(invitations)
      : firstAnswerPending(subscription));
  if (checking) return <Loading label={t("app.title")} />;
  return children(
    entry({
      signedIn,
      verified,
      subscription: subscription.data,
      lists: lists.data,
      invitations: invitations.data,
      onboarded: onboarded.data,
      importing: oldLists.offer.opens !== null,
    }),
  );
}
