import { DurableObject } from "cloudflare:workers";
import { liveSocket } from "@tastik/contracts";
import type { LiveRooms } from "./socket.ts";

export class ListRoom extends DurableObject {
  override async fetch(request: Request) {
    const accountId = new URL(request.url).searchParams.get("account") ?? "";
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [accountId]);
    return new Response(null, { status: 101, webSocket: client });
  }

  changed() {
    for (const socket of this.ctx.getWebSockets()) send(socket, liveSocket.changed);
  }

  removed(accountIds: readonly string[]) {
    for (const accountId of accountIds) {
      for (const socket of this.ctx.getWebSockets(accountId)) {
        send(socket, liveSocket.removed);
        closeQuietly(socket, liveSocket.removedCode);
      }
    }
  }

  override webSocketMessage() {}

  override webSocketClose(socket: WebSocket, code: number) {
    closeQuietly(socket, code);
  }
}

function send(socket: WebSocket, message: string) {
  try {
    socket.send(message);
  } catch {
    closeQuietly(socket, 1011);
  }
}

function closeQuietly(socket: WebSocket, code: number) {
  try {
    socket.close(code);
  } catch {
    return;
  }
}

export function durableListRooms(
  rooms: DurableObjectNamespace<ListRoom>,
  waitUntil: (work: Promise<unknown>) => void,
): LiveRooms {
  const room = (listId: string) => rooms.get(rooms.idFromName(listId));
  const inBackground = (work: Promise<unknown>) => waitUntil(work.catch(() => undefined));
  return {
    changed(listId) {
      inBackground(room(listId).changed());
    },
    removed(listId, accountIds) {
      if (accountIds.length > 0) inBackground(room(listId).removed(accountIds));
    },
    async connect({ listId, accountId }, request) {
      const url = new URL("https://room/connect");
      url.searchParams.set("account", accountId);
      return room(listId).fetch(url, { headers: request.headers });
    },
  };
}
