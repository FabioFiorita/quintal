import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo, Server } from "node:net";
import { Readable } from "node:stream";

async function listen(server: Server, port: number) {
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
}

const stopper = (server: ReturnType<typeof createServer>) => () => {
  server.close();
  server.closeAllConnections();
};

function requestFrom(incoming: IncomingMessage, origin: string) {
  const { method = "GET", url = "/" } = incoming;
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (value !== undefined) headers.set(name, String(value));
  }
  const body = method === "GET" || method === "HEAD" ? null : Readable.toWeb(incoming);
  return new Request(origin + url, { method, headers, body, duplex: "half" } as RequestInit);
}

type Answering = (request: Request) => Promise<Response>;

/**
 * Serves what a function answers at http://localhost, for a server that a test runs in its own process.
 * Whoever asks before the function is known gets its answer then.
 */
export async function localSite(port = 0) {
  const answering = Promise.withResolvers<Answering>();
  const server = createServer((incoming, outgoing) => void respond(incoming, outgoing));
  const origin = `http://localhost:${await listen(server, port)}`;

  async function respond(incoming: IncomingMessage, outgoing: ServerResponse) {
    const answer = await answering.promise;
    const answered = await answer(requestFrom(incoming, origin));
    const cookies = answered.headers.getSetCookie();
    const headers = Object.fromEntries(answered.headers);
    const written = cookies.length > 0 ? { ...headers, "set-cookie": cookies } : headers;
    outgoing.writeHead(answered.status, written);
    outgoing.end(Buffer.from(await answered.arrayBuffer()));
  }

  return { origin, stop: stopper(server), answer: answering.resolve };
}
