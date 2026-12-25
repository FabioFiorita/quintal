import {
  v4ActiveListsQueryOptions,
  listsQueryOptions,
  opensOnPaywall,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
  tastikOnboarding,
  useTastikClient,
} from "@tastik/client";
import { EntryGate as PhoneEntryGate, type EntryGateProps } from "@quintal/phone";
import { useQuery } from "@tanstack/react-query";
import { firstAnswerPending } from "../../ui/index.ts";
import { useTastikImport } from "../import/offer.ts";

function useNewcomer(ready: boolean) {
  const client = useTastikClient();
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const enabled = ready && subscription.data?.active === false;
  const active = useQuery({ ...v4ActiveListsQueryOptions(client), enabled });
  const lists = useQuery({ ...listsQueryOptions(client), enabled });
  const invitations = useQuery({ ...receivedInvitationsQueryOptions(client), enabled });
  if ([subscription, active, lists, invitations].some(firstAnswerPending)) return undefined;
  if (!enabled || !lists.data || !invitations.data) return false;
  return opensOnPaywall({
    subscription: subscription.data,
    lists: lists.data,
    invitations: invitations.data,
    v4ActiveLists: active.data,
  });
}

export function EntryGate({ account, children }: EntryGateProps) {
  const ready = account?.emailVerified === true;
  return (
    <PhoneEntryGate
      account={account}
      flow={tastikOnboarding}
      oldData={useTastikImport({ enabled: ready })}
      newcomer={useNewcomer(ready)}
    >
      {children}
    </PhoneEntryGate>
  );
}
