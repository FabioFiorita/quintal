import { accessibleList, type ListsContext, type ListStore } from "../lists/domain.ts";

export interface ListRooms {
  changed(listId: string): void;
  removed(listId: string, accountIds: readonly string[]): void;
}

export interface LiveAccess {
  listId: string;
  accountId: string;
}

export interface SignedLiveAccess extends LiveAccess {
  expiresAt: string;
}

export interface LiveTickets {
  sign(access: SignedLiveAccess): Promise<string>;
  read(ticket: string, now: string): Promise<LiveAccess | undefined>;
}

export interface LiveContext extends ListsContext {
  tickets: LiveTickets;
}

export const ticketLifetime = 60_000;

export async function liveTicket(context: LiveContext, listId: string) {
  await accessibleList(context, listId);
  const expiresAt = new Date(Date.parse(context.now()) + ticketLifetime).toISOString();
  const ticket = await context.tickets.sign({ listId, accountId: context.accountId, expiresAt });
  return { ticket, expiresAt };
}

export async function liveAccess(
  context: { store: ListStore; tickets: LiveTickets; now(): string },
  ticket: string,
) {
  const access = await context.tickets.read(ticket, context.now());
  if (!access) return undefined;
  const list = await context.store.list(access.accountId, access.listId);
  return list ? access : undefined;
}
