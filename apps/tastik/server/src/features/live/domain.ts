import { accessibleList, type ListsContext, type ListStore } from "../lists/domain.ts";
import { readTicket, signTicket } from "./ticket.pure.ts";

export interface ListRooms {
  changed(listId: string): void;
  removed(listId: string, accountIds: readonly string[]): void;
}

export interface LiveContext extends ListsContext {
  liveSecret: string;
}

export const ticketLifetime = 60_000;

export async function liveTicket(context: LiveContext, listId: string) {
  await accessibleList(context, listId);
  const expiresAt = new Date(Date.parse(context.now()) + ticketLifetime).toISOString();
  const ticket = await signTicket(context.liveSecret, {
    listId,
    accountId: context.accountId,
    expiresAt,
  });
  return { ticket, expiresAt };
}

export async function liveAccess(
  context: { store: ListStore; liveSecret: string; now(): string },
  ticket: string,
) {
  const access = await readTicket(context.liveSecret, ticket, context.now());
  if (!access) return undefined;
  const list = await context.store.list(access.accountId, access.listId);
  return list ? access : undefined;
}
