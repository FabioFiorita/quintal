import type { ListStore } from "../lists/domain.ts";
import { liveAccess, type ListRooms, type LiveAccess } from "./domain.ts";
import { liveTickets } from "./ticket.ts";

export interface LiveRooms extends ListRooms {
  connect(access: LiveAccess, request: Request): Promise<Response>;
}

export async function openLiveSocket(
  request: Request,
  context: { store: ListStore; liveSecret: string; now(): string; rooms: LiveRooms },
) {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return new Response(null, { status: 426, headers: { upgrade: "websocket" } });
  }
  const tickets = liveTickets(context.liveSecret);
  const access = await liveAccess(
    { ...context, tickets },
    new URL(request.url).searchParams.get("ticket") ?? "",
  );
  if (!access) return new Response(null, { status: 403 });
  return context.rooms.connect(access, request);
}
