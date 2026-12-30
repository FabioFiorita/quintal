import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer } from "ws";
import { sandboxHeader, sandboxPath } from "./address.pure.ts";
import { sandboxHost, type OpenSamples, type OpenSandbox } from "./host.ts";

async function requestFrom(incoming: IncomingMessage) {
  const origin = `http://${incoming.headers.host}`;
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (value !== undefined) headers.set(name, String(value));
  }
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk as Buffer);
  const { method = "GET", url = "/" } = incoming;
  const body = method === "GET" || method === "HEAD" ? null : Buffer.concat(chunks);
  return new Request(origin + url, { method, headers, body });
}

async function send(response: Response, outgoing: ServerResponse) {
  outgoing.statusCode = response.status;
  outgoing.setHeaders(response.headers);
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}

type Next = (error?: unknown) => void;

export interface Served<About = never> {
  readonly openSandbox: OpenSandbox;
  readonly openSamples?: OpenSamples<About>;
}

type Host = Promise<ReturnType<typeof sandboxHost>>;

function serveSockets(server: Server, host: Host) {
  const sockets = new WebSocketServer({ noServer: true });
  const others = server.listeners("upgrade");
  server.removeAllListeners("upgrade");
  server.on("upgrade", (incoming: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (!incoming.url?.startsWith("/api/")) {
      for (const other of others) other.call(server, incoming, socket, head);
      return;
    }
    const url = `http://${incoming.headers.host}${incoming.url}`;
    sockets.handleUpgrade(incoming, socket, head, (live) => {
      void host.then((ready) => {
        const opened = ready.openSocket(url, {
          open: () => undefined,
          message: (data) => live.send(String(data)),
          close: () => live.close(),
        });
        if (!opened) return live.close();
        live.on("close", () => opened.close());
      });
    });
  });
}

export function sandboxMiddleware<About>(load: () => Promise<Served<About>>) {
  let host: Host | undefined;
  const servers = new WeakSet<Server>();
  return (incoming: IncomingMessage, outgoing: ServerResponse, next: Next) => {
    const { url = "/", headers } = incoming;
    const served =
      url.startsWith(sandboxPath) ||
      url.startsWith("/api/") ||
      headers[sandboxHeader] !== undefined;
    if (!served) return next();
    host ??= load().then(({ openSandbox, openSamples }) => sandboxHost(openSandbox, openSamples));
    const { server } = incoming.socket as { server?: Server };
    if (server && !servers.has(server)) {
      servers.add(server);
      serveSockets(server, host);
    }
    void Promise.all([host, requestFrom(incoming)])
      .then(([{ answer }, request]) => answer(request))
      .then((answered) => (answered ? send(answered, outgoing) : next()))
      .catch(next);
  };
}
