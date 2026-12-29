import { serve } from "@hono/node-server";

export type Answer = (request: Request) => Response | Promise<Response>;

export async function listen(answer: Answer, hostname: string, port: number) {
  const listening = Promise.withResolvers<number>();
  const server = serve({ fetch: answer, hostname, port }, (address) =>
    listening.resolve(address.port),
  );
  server.on("error", listening.reject);
  return {
    port: await listening.promise,
    close(then?: () => void) {
      server.close(then);
      if ("closeAllConnections" in server) server.closeAllConnections();
    },
  };
}
