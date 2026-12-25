import { tastik } from "../../product.ts";
import { receivedInvitationsKey } from "./keys.ts";

export const [receivedInvitationsQueryOptions, useReceivedInvitations] = tastik.query(
  receivedInvitationsKey,
  (client) => client.receivedInvitations(),
);
