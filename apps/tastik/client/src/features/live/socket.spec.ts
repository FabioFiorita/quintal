import { liveSocket, type LiveTicket } from "@tastik/contracts";
import { beforeEach, expect, test, vi } from "vitest";
import { TastikApiError } from "../../errors.ts";
import {
  liveSocketUrl,
  watchOverSocket,
  type LiveSocketEvents,
  type OpenLiveSocket,
} from "./socket.ts";

interface OpenedSocket {
  url: string;
  events: LiveSocketEvents;
  closed: boolean;
}

let opened: OpenedSocket[];
let heard: string[];

const openSocket: OpenLiveSocket = (url, events) => {
  const socket: OpenedSocket = { url, events, closed: false };
  opened.push(socket);
  return {
    close: () => {
      socket.closed = true;
    },
  };
};

function watch(
  ticket: () => Promise<LiveTicket> = async () => ({
    ticket: "a.b",
    expiresAt: "2026-01-01T00:01:00.000Z",
  }),
) {
  return watchOverSocket({
    ticket,
    socketUrl: (value) => liveSocketUrl("https://tastik.example", value),
    openSocket,
    watch: { changed: () => heard.push("changed"), ended: () => heard.push("ended") },
  });
}

beforeEach(() => {
  opened = [];
  heard = [];
});

test("opens the list's socket with a fresh ticket, catches up once open, and hears each change", async () => {
  const stop = watch();
  await vi.waitFor(() => expect(opened).toHaveLength(1));
  const [socket] = opened;
  expect(socket?.url).toBe("wss://tastik.example/api/live?ticket=a.b");
  expect(heard).toEqual([]);
  socket?.events.open();
  socket?.events.message(liveSocket.changed);
  socket?.events.message("something newer");
  expect(heard).toEqual(["changed", "changed"]);
  stop();
  socket?.events.close();
  expect(socket?.closed).toBe(true);
  expect(heard).toEqual(["changed", "changed"]);
});

test("a dropped connection ends the watch without reconnecting by itself", async () => {
  watch();
  await vi.waitFor(() => expect(opened).toHaveLength(1));
  opened[0]?.events.open();
  opened[0]?.events.close();
  opened[0]?.events.close();
  expect(heard).toEqual(["changed", "ended"]);
  expect(opened).toHaveLength(1);
});

test("a ticket that can't be fetched ends the watch before any socket opens", async () => {
  watch(() => Promise.reject(new TypeError("Network request failed")));
  await vi.waitFor(() => expect(heard).toEqual(["ended"]));
  watch(() => Promise.reject(new TastikApiError(404, { error: "list_not_found" })));
  await vi.waitFor(() => expect(heard).toEqual(["ended", "ended"]));
  expect(opened).toEqual([]);
});

test("a person removed from the list stops listening and the screen checks the list", async () => {
  watch();
  await vi.waitFor(() => expect(opened).toHaveLength(1));
  opened[0]?.events.open();
  opened[0]?.events.message(liveSocket.removed);
  opened[0]?.events.close();
  expect(heard).toEqual(["changed", "ended", "changed"]);
  expect(opened[0]?.closed).toBe(true);
});
