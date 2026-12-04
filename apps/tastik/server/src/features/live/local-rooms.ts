import { liveSocket } from "@tastik/contracts";
import type { ListStore } from "../lists/domain.ts";
import type { ListRooms } from "./domain.ts";
import { openLiveSocket } from "./socket.ts";
import type { LiveAccess } from "./ticket.pure.ts";

export type RoomEvent = { changed: string } | { removed: string; accountIds: readonly string[] };

export interface LocalSocketEvents {
  open(): void;
  message(data: unknown): void;
  close(): void;
}

interface LocalSocket extends LiveAccess {
  events: LocalSocketEvents;
}

export function localListRooms(context: { store: ListStore; liveSecret: string; now(): string }) {
  const events: RoomEvent[] = [];
  const sockets = new Set<LocalSocket>();
  const rooms: ListRooms = {
    changed(listId) {
      events.push({ changed: listId });
      for (const socket of sockets) {
        if (socket.listId === listId)
          queueMicrotask(() => socket.events.message(liveSocket.changed));
      }
    },
    removed(listId, accountIds) {
      events.push({ removed: listId, accountIds });
      for (const socket of sockets) {
        if (socket.listId !== listId || !accountIds.includes(socket.accountId)) continue;
        sockets.delete(socket);
        queueMicrotask(() => {
          socket.events.message(liveSocket.removed);
          socket.events.close();
        });
      }
    },
  };

  function open(url: string, socketEvents: LocalSocketEvents) {
    let socket: LocalSocket | undefined;
    let closed = false;
    const request = new Request(url.replace(/^ws/, "http"), {
      headers: { upgrade: "websocket" },
    });
    void openLiveSocket(request, {
      ...context,
      rooms: {
        ...rooms,
        async connect(access) {
          socket = { ...access, events: socketEvents };
          return new Response(null, { status: 204 });
        },
      },
    }).then(() => {
      if (closed) return;
      if (!socket) {
        closed = true;
        return socketEvents.close();
      }
      sockets.add(socket);
      socketEvents.open();
    });
    return {
      close() {
        if (closed) return;
        closed = true;
        if (socket) sockets.delete(socket);
        queueMicrotask(() => socketEvents.close());
      },
    };
  }

  return { rooms, events, open, clear: () => sockets.clear() };
}
