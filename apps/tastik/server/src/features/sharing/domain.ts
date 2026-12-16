import {
  accessibleList,
  ListsError,
  listSummary,
  ownersList,
  type ListReference,
  type ListsContext,
  type ListSummary,
} from "../lists/domain.ts";
import type { ListRooms } from "../live/domain.ts";

export interface Invitation {
  id: string;
  email: string;
  createdAt: string;
}

export interface InvitationRecord extends Invitation {
  listId: string;
  invitedBy: string;
}

export interface ReceivedInvitation {
  id: string;
  list: ListReference;
  from: { name: string; email: string };
  createdAt: string;
}

export interface SharingAccount {
  email: string;
  emailVerified: boolean;
  name: string;
}

export type InvitationLocale = "en" | "pt-BR";

export interface InvitationEmail {
  to: string;
  locale: InvitationLocale;
  listName: string;
  from: string;
}

export interface SharingStore {
  account(accountId: string): Promise<SharingAccount | undefined>;
  memberEmails(listId: string): Promise<string[]>;
  memberIds(listId: string): Promise<string[]>;
  invitations(listId: string): Promise<Invitation[]>;
  invitation(invitationId: string): Promise<InvitationRecord | undefined>;
  invitationsFor(email: string): Promise<ReceivedInvitation[]>;
  insertInvitation(invitation: InvitationRecord): Promise<void>;
  deleteInvitation(invitationId: string): Promise<void>;
  acceptInvitation(invitation: InvitationRecord, accountId: string, at: string): Promise<boolean>;
  removeMember(listId: string, accountId: string): Promise<void>;
  stopSharing(listId: string): Promise<void>;
}

export interface SharingContext extends ListsContext {
  sharing: SharingStore;
  requireOwnerSubscription(ownerId: string): Promise<void>;
  locale: InvitationLocale;
  sendInvitation(email: InvitationEmail): Promise<void>;
  rooms: ListRooms;
}

export function emailKey(email: string) {
  return email.trim().toLowerCase();
}

async function signedInAccount(context: SharingContext) {
  const account = await context.sharing.account(context.accountId);
  if (!account) throw new ListsError("not_signed_in");
  return account;
}

async function verifiedAccount(context: SharingContext) {
  const account = await signedInAccount(context);
  if (!account.emailVerified) throw new ListsError("email_not_verified");
  return account;
}

export async function invite(
  context: SharingContext,
  listId: string,
  input: { email: string },
): Promise<Invitation> {
  const list = await ownersList(context, listId);
  const owner = await verifiedAccount(context);
  const email = emailKey(input.email);
  const members = await context.sharing.memberEmails(listId);
  if (email === emailKey(owner.email) || members.some((entry) => emailKey(entry) === email)) {
    throw new ListsError("already_on_list");
  }
  const invitations = await context.sharing.invitations(listId);
  const existing = invitations.find((entry) => entry.email === email);
  if (existing) return existing;
  if (members.length + invitations.length >= context.rules.limits.collaboratorsPerList) {
    throw new ListsError("collaborator_limit_reached");
  }
  const invitation = {
    id: context.newId(),
    listId,
    email,
    invitedBy: context.accountId,
    createdAt: context.now(),
  };
  await context.sharing.insertInvitation(invitation);
  await context.sendInvitation({
    to: email,
    locale: context.locale,
    listName: list.name,
    from: owner.name || owner.email,
  });
  return { id: invitation.id, email, createdAt: invitation.createdAt };
}

export async function pendingInvitations(context: SharingContext, listId: string) {
  await ownersList(context, listId);
  return context.sharing.invitations(listId);
}

export async function cancelInvitation(
  context: SharingContext,
  listId: string,
  invitationId: string,
) {
  await ownersList(context, listId);
  const invitation = await context.sharing.invitation(invitationId);
  if (invitation?.listId !== listId) throw new ListsError("invitation_not_found");
  await context.sharing.deleteInvitation(invitationId);
}

export async function receivedInvitations(context: SharingContext) {
  const account = await signedInAccount(context);
  if (!account.emailVerified) return [];
  return context.sharing.invitationsFor(emailKey(account.email));
}

async function invitationFor(context: SharingContext, invitationId: string) {
  const account = await signedInAccount(context);
  const invitation = await context.sharing.invitation(invitationId);
  if (!invitation || invitation.email !== emailKey(account.email)) {
    throw new ListsError("invitation_not_found");
  }
  return { account, invitation };
}

export async function acceptInvitation(
  context: SharingContext,
  invitationId: string,
): Promise<ListSummary> {
  const { account, invitation } = await invitationFor(context, invitationId);
  if (!account.emailVerified) throw new ListsError("email_not_verified");
  await context.requireOwnerSubscription(invitation.invitedBy);
  const accepted = await context.sharing.acceptInvitation(
    invitation,
    context.accountId,
    context.now(),
  );
  if (!accepted) throw new ListsError("invitation_not_found");
  context.rooms.changed(invitation.listId);
  return listSummary(context, invitation.listId);
}

export async function declineInvitation(context: SharingContext, invitationId: string) {
  const { invitation } = await invitationFor(context, invitationId);
  await context.sharing.deleteInvitation(invitationId);
  context.rooms.changed(invitation.listId);
}

export async function removeCollaborator(
  context: SharingContext,
  listId: string,
  accountId: string,
) {
  await ownersList(context, listId);
  if (!(await context.sharing.memberIds(listId)).includes(accountId)) {
    throw new ListsError("collaborator_not_found");
  }
  await context.sharing.removeMember(listId, accountId);
  context.rooms.removed(listId, [accountId]);
}

export async function leaveList(context: SharingContext, listId: string) {
  const list = await accessibleList(context, listId);
  if (list.role === "owner") throw new ListsError("forbidden");
  await context.sharing.removeMember(listId, context.accountId);
  context.rooms.removed(listId, [context.accountId]);
}

export async function stopSharing(context: SharingContext, listId: string) {
  await ownersList(context, listId);
  const editors = await context.sharing.memberIds(listId);
  await context.sharing.stopSharing(listId);
  context.rooms.removed(listId, editors);
}
