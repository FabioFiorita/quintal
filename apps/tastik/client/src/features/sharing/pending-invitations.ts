import { tastik } from "../../product.ts";
import { pendingInvitationsKey } from "./keys.ts";

export const [pendingInvitationsQueryOptions, usePendingInvitations] = tastik.query(
  pendingInvitationsKey,
  (client, _signal, listId) => client.pendingInvitations(listId),
);
