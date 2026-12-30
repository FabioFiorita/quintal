import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { parentPort, workerData } from "node:worker_threads";
import { sandboxMiddleware, type Served } from "./middleware.ts";

async function load() {
  const served = (await import(workerData as string)) as Served;
  const firstOpened = await served.openSandbox({
    origin: "http://127.0.0.1",
    now: () => new Date().toISOString(),
  });
  await firstOpened.dispose();
  return served;
}

const loaded = load();
const serve = sandboxMiddleware(() => loaded);
const server = createServer((incoming, outgoing) =>
  serve(incoming, outgoing, (error) => {
    outgoing.statusCode = error === undefined ? 404 : 500;
    outgoing.end(String(error));
  }),
);
server.listen(0, "127.0.0.1");
await once(server, "listening");
parentPort?.postMessage((server.address() as AddressInfo).port);
await loaded;
