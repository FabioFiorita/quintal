import {
  listsQueryOptions,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
  tastikOnboarding,
  useTastikClient,
} from "@tastik/client";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { createContext, use, type ReactNode } from "react";
import { Loading, useLanguage, useLastDecision } from "../../ui/index.ts";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { useSavedOnboarding } from "../onboarding/device.ts";
import { entry } from "./entry.ts";

type Entry = ReturnType<typeof entry>;

const DecidedEntry = createContext<Entry | undefined>(undefined);

export function useEntry() {
  const decided = use(DecidedEntry);
  if (!decided) throw new Error("useEntry reads the decision of an EntryGate above it.");
  return decided;
}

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
  children: (opens: Entry) => ReactNode;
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
  const saved = useSavedOnboarding();
  const checking =
    saved === undefined ||
    (unsubscribed
      ? firstAnswerPending(lists) || firstAnswerPending(invitations)
      : firstAnswerPending(subscription));
  const opens = useLastDecision(
    checking
      ? undefined
      : entry({
          signedIn,
          verified,
          subscription: subscription.data,
          lists: lists.data,
          invitations: invitations.data,
          reachedAccount: reachedAccount(tastikOnboarding, saved ?? null),
        }),
  );
  if (!opens) return <Loading label={t("app.title")} />;
  return <DecidedEntry value={opens}>{children(opens)}</DecidedEntry>;
}
