import { liveSocket, type LiveTicket } from "@tastik/contracts";
import type { ListWatch } from "../../client.ts";

export interface LiveSocketEvents {
  open(): void;
  message(data: unknown): void;
  close(): void;
}

export interface LiveSocket {
  close(): void;
}

export type OpenLiveSocket = (url: string, events: LiveSocketEvents) => LiveSocket;

export const openWebSocket: OpenLiveSocket = (url, events) => {
  const socket = new WebSocket(url);
  socket.onopen = () => events.open();
  socket.onmessage = (event) => events.message(event.data);
  socket.onclose = () => events.close();
  return socket;
};

export function liveSocketUrl(baseUrl: string, ticket: string) {
  const url = new URL(liveSocket.path, baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("ticket", ticket);
  return url.toString();
}

export function watchOverSocket({
  ticket,
  socketUrl,
  openSocket,
  watch,
}: {
  ticket: () => Promise<LiveTicket>;
  socketUrl: (ticket: string) => string;
  openSocket: OpenLiveSocket;
  watch: ListWatch;
}) {
  let done = false;
  let socket: LiveSocket | undefined;

  function end() {
    if (done) return;
    done = true;
    socket?.close();
    watch.ended();
  }

  async function connect() {
    const opened = await ticket().catch(() => undefined);
    if (done) return;
    if (!opened) return end();
    socket = openSocket(socketUrl(opened.ticket), {
      open() {
        if (!done) watch.changed();
      },
      message(data) {
        if (done) return;
        if (data === liveSocket.changed) watch.changed();
        if (data === liveSocket.removed) {
          end();
          watch.changed();
        }
      },
      close: end,
    });
  }

  void connect();
  return () => {
    done = true;
    socket?.close();
  };
}
