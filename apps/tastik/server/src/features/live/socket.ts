import type { ListStore } from "../lists/domain.ts";
import { liveAccess, type ListRooms } from "./domain.ts";
import type { LiveAccess } from "./ticket.pure.ts";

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
  const access = await liveAccess(context, new URL(request.url).searchParams.get("ticket") ?? "");
  if (!access) return new Response(null, { status: 403 });
  return context.rooms.connect(access, request);
}
