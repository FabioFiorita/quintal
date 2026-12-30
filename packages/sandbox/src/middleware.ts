import type { IncomingMessage, ServerResponse } from "node:http";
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

export function sandboxMiddleware<About>(load: () => Promise<Served<About>>) {
  let host: Promise<ReturnType<typeof sandboxHost>> | undefined;
  return (incoming: IncomingMessage, outgoing: ServerResponse, next: Next) => {
    const { url = "/", headers } = incoming;
    const served =
      url === sandboxPath || url.startsWith("/api/") || headers[sandboxHeader] !== undefined;
    if (!served) return next();
    host ??= load().then(({ openSandbox, openSamples }) => sandboxHost(openSandbox, openSamples));
    void Promise.all([host, requestFrom(incoming)])
      .then(([answer, request]) => answer(request))
      .then((answered) => (answered ? send(answered, outgoing) : next()))
      .catch(next);
  };
}
