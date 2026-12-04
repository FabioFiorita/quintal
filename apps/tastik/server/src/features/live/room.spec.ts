import { liveSocket } from "@tastik/contracts";
import { unstable_startWorker } from "wrangler";
import { afterAll, beforeAll, expect, test } from "vitest";

let worker: Awaited<ReturnType<typeof unstable_startWorker>>;
let origin: URL;

beforeAll(async () => {
  worker = await unstable_startWorker({
    entrypoint: new URL("./testing-worker.ts", import.meta.url).pathname,
    compatibilityDate: "2026-11-29",
    bindings: {
      LIST_ROOMS: { type: "durable_object_namespace", class_name: "ListRoom" },
    },
    migrations: [{ tag: "list-rooms", new_sqlite_classes: ["ListRoom"] }],
    dev: { server: { hostname: "127.0.0.1", port: 0 }, inspector: false, persist: false },
  });
  await worker.ready;
  origin = await worker.url;
}, 60_000);

afterAll(async () => worker?.dispose());

function listen(socket: WebSocket) {
  const received: string[] = [];
  const waiting: ((message: string) => void)[] = [];
  socket.addEventListener("message", (event) => {
    const next = waiting.shift();
    if (next) next(String(event.data));
    else received.push(String(event.data));
  });
  return {
    next: () =>
      new Promise<string>((resolve) => {
        const message = received.shift();
        if (message === undefined) waiting.push(resolve);
        else resolve(message);
      }),
  };
}

async function join(listId: string, accountId: string) {
  const url = new URL(`/connect?list=${listId}&account=${accountId}`, origin);
  url.protocol = "ws:";
  const socket = new WebSocket(url.toString());
  const connection = { socket, ...listen(socket) };
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve);
    socket.addEventListener("error", reject);
  });
  return connection;
}

async function tell(path: string) {
  const response = await worker.fetch(new URL(path, origin).toString());
  expect(response.status).toBe(204);
}

test("a change reaches every open screen of that list and no other list", async () => {
  const ana = await join("groceries", "ana");
  const bea = await join("groceries", "bea");
  const elsewhere = await join("packing", "ana");
  await tell("/changed?list=groceries");
  expect(await ana.next()).toBe(liveSocket.changed);
  expect(await bea.next()).toBe(liveSocket.changed);
  await tell("/removed?list=packing&account=ana");
  expect(await elsewhere.next()).toBe(liveSocket.removed);
  for (const { socket } of [ana, bea, elsewhere]) socket.close();
});

test("removing someone tells and closes only their connections", async () => {
  const ana = await join("market", "ana");
  const beaPhone = await join("market", "bea");
  const beaDesk = await join("market", "bea");
  await tell("/removed?list=market&account=bea");
  expect(await beaPhone.next()).toBe(liveSocket.removed);
  expect(await beaDesk.next()).toBe(liveSocket.removed);
  await tell("/changed?list=market");
  expect(await ana.next()).toBe(liveSocket.changed);
  expect([WebSocket.CLOSING, WebSocket.CLOSED]).toContain(beaPhone.socket.readyState);
  expect([WebSocket.CLOSING, WebSocket.CLOSED]).toContain(beaDesk.socket.readyState);
  ana.socket.close();
});
