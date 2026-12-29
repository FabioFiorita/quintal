import { request as plain, type IncomingMessage } from "node:http";
import { request as secure } from "node:https";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import type { Machine } from "./connection.ts";

const sentOn = ["accept", "content-type", "range"];
const keptBack = new Set(["connection", "keep-alive", "set-cookie", "transfer-encoding"]);
const connectWait = 10_000;
const withoutBody = new Set([204, 205, 304]);

function answerFrom(message: IncomingMessage) {
  const status = message.statusCode ?? 502;
  const headers = new Headers();
  for (const [name, value] of Object.entries(message.headers)) {
    if (value !== undefined && !keptBack.has(name)) headers.set(name, String(value));
  }
  const empty = withoutBody.has(status);
  if (empty) message.resume();
  return new Response(empty ? null : (Readable.toWeb(message) as BodyInit), { status, headers });
}

export function forward(request: Request, { address, token }: Machine): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const target = new URL(address);
  target.pathname = pathname;
  target.search = search;
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  for (const name of sentOn) {
    const value = request.headers.get(name);
    if (value !== null) headers[name] = value;
  }
  return new Promise((resolve, reject) => {
    const send = target.protocol === "https:" ? secure : plain;
    const outgoing = send(target, { method: request.method, headers }, (message) =>
      resolve(answerFrom(message)),
    );
    outgoing.on("error", reject);
    outgoing.on("socket", (socket) => {
      AbortSignal.timeout(connectWait).addEventListener("abort", () => {
        if (socket.connecting) outgoing.destroy(new Error(`${address} didn't answer.`));
      });
    });
    if (request.body) Readable.fromWeb(request.body as ReadableStream).pipe(outgoing);
    else outgoing.end();
  });
}
