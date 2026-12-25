import {
  v4ActiveListsQueryOptions,
  listsQueryOptions,
  opensOnPaywall,
  receivedInvitationsQueryOptions,
  subscriptionQueryOptions,
  tastikOnboarding,
  useTastikClient,
} from "@tastik/client";
import {
  EntryGate as PhoneEntryGate,
  useSavedOnboarding,
  type EntryGateProps,
} from "@quintal/phone";
import { useQuery } from "@tanstack/react-query";
import { firstAnswerPending } from "../../ui/index.ts";
import { useTastikImport } from "../import/screens.ts";

export function EntryGate({ account, children }: EntryGateProps) {
  const ready = account?.emailVerified === true;
  return (
    <PhoneEntryGate
      account={account}
      flow={tastikOnboarding}
      saved={useSavedOnboarding()}
      oldData={useTastikImport({ enabled: ready })}
      newcomer={useNewcomer(ready)}
    >
      {children}
    </PhoneEntryGate>
  );
}

function useNewcomer(ready: boolean) {
  const client = useTastikClient();
  const subscription = useQuery({ ...subscriptionQueryOptions(client), enabled: ready });
  const lapsed = ready && subscription.data?.active === false ? subscription.data : undefined;
  const enabled = lapsed !== undefined;
  const active = useQuery({ ...v4ActiveListsQueryOptions(client), enabled });
  const lists = useQuery({ ...listsQueryOptions(client), enabled });
  const invitations = useQuery({ ...receivedInvitationsQueryOptions(client), enabled });
  if ([subscription, active, lists, invitations].some(firstAnswerPending)) return undefined;
  if (!lapsed || !lists.data || !invitations.data) return false;
  return opensOnPaywall({
    subscription: lapsed,
    lists: lists.data,
    invitations: invitations.data,
    v4ActiveLists: active.data,
  });
}
