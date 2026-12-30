import {
  changeCachedQuery,
  refreshAfterLastChange,
  restoreCachedQuery,
  type CachedChange,
  inNoLine,
} from "@quintal/api/client";
import type { Invitation, ListDetail, Member } from "@tastik/contracts";
import type { QueryClient } from "@tanstack/react-query";
import {
  changeCachedList,
  listKey,
  refreshLists,
  restoreCachedList,
  type CachedListChange,
} from "../lists/keys.ts";

export const receivedInvitationsKey = ["tastik", "invitations"] as const;

export function pendingInvitationsKey(listId: string) {
  return [...listKey(listId), "invitations"] as const;
}

export function reloadSharing(queryClient: QueryClient) {
  return Promise.all([
    refreshLists(queryClient),
    queryClient.invalidateQueries({ queryKey: receivedInvitationsKey }),
  ]);
}

const mutationKey = ["tastik", "sharing-change"] as const;

export const sharingChange = {
  mutationKey,
  ...inNoLine,
  onSettled: (
    _data: unknown,
    _error: unknown,
    _variables: unknown,
    _before: unknown,
    { client }: { client: QueryClient },
  ) => {
    void refreshAfterLastChange(client, mutationKey, () => reloadSharing(client));
  },
} as const;

export interface PeopleWhoStay {
  readonly member?: (member: Member) => boolean;
  readonly invitation?: (invitation: Invitation) => boolean;
}

export interface CachedPeopleChange {
  readonly list: CachedListChange;
  readonly invitations: CachedChange<Invitation[]>;
}

const stays = () => true;

export async function keepCachedPeople(
  queryClient: QueryClient,
  listId: string,
  { member = stays, invitation = stays }: PeopleWhoStay,
): Promise<CachedPeopleChange> {
  const invitationsKey = pendingInvitationsKey(listId);
  const members = queryClient.getQueryData<ListDetail>(listKey(listId))?.members;
  const pending = queryClient.getQueryData<Invitation[]>(invitationsKey);
  const shared =
    members &&
    pending &&
    (pending.some(invitation) || members.some((entry) => entry.role === "editor" && member(entry)));
  const [list, invitations] = await Promise.all([
    changeCachedList(
      queryClient,
      listId,
      (detail) => ({
        ...detail,
        members: detail.members.filter(member),
        shared: shared ?? detail.shared,
      }),
      (summary) => ({ ...summary, shared: shared ?? summary.shared }),
    ),
    changeCachedQuery<Invitation[]>(queryClient, invitationsKey, (cached) =>
      cached.filter(invitation),
    ),
  ]);
  return { list, invitations };
}

export function restoreCachedPeople(
  queryClient: QueryClient,
  listId: string,
  before: CachedPeopleChange | undefined,
) {
  restoreCachedList(queryClient, listId, before?.list);
  restoreCachedQuery(queryClient, pendingInvitationsKey(listId), before?.invitations);
}
