import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { ProvidedContext } from "vitest";
import { sandboxMiddleware, type Served } from "./middleware.ts";

declare module "vitest" {
  interface ProvidedContext {
    sandboxes: string;
  }
}

interface Project {
  provide<Key extends keyof ProvidedContext>(key: Key, value: ProvidedContext[Key]): void;
}

export function testSandboxes<About>(load: () => Promise<Served<About>>) {
  return async (project: Project) => {
    const served = await load();
    const firstOpened = await served.openSandbox({
      origin: "http://127.0.0.1",
      now: () => new Date().toISOString(),
    });
    await firstOpened.dispose();
    const serve = sandboxMiddleware(async () => served);
    const server = createServer((incoming, outgoing) =>
      serve(incoming, outgoing, (error) => {
        outgoing.statusCode = error === undefined ? 404 : 500;
        outgoing.end(String(error));
      }),
    );
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    project.provide("sandboxes", `http://127.0.0.1:${port}`);
    return () => {
      server.closeAllConnections();
      server.close();
    };
  };
}
