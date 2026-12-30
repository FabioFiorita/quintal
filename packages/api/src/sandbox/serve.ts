import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { sandboxMiddleware, type Served } from "./middleware.ts";

async function load(module: string) {
  const served = (await import(module)) as Served;
  const firstOpened = await served.openSandbox({
    origin: "http://127.0.0.1",
    now: () => new Date().toISOString(),
  });
  await firstOpened.dispose();
  return served;
}

export async function serveOnPort(module: string, port = 0) {
  const loaded = load(module);
  const serve = sandboxMiddleware(() => loaded);
  const server = createServer((incoming, outgoing) =>
    serve(incoming, outgoing, (error) => {
      outgoing.statusCode = error === undefined ? 404 : 500;
      outgoing.end(String(error));
    }),
  );
  server.listen(port, "127.0.0.1");
  await Promise.all([once(server, "listening"), loaded]);
  return (server.address() as AddressInfo).port;
}
