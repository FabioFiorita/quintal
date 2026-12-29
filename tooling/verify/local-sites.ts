import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, request, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createSecureServer } from "node:https";
import type { AddressInfo, Server } from "node:net";
import { join } from "node:path";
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

/** Serves what a function answers at http://localhost, for a server that a test runs in its own process. */
export async function localSite(port = 0) {
  const server = createServer();
  const origin = `http://localhost:${await listen(server, port)}`;
  return {
    origin,
    stop: stopper(server),
    answer(answering: (request: Request) => Promise<Response>) {
      server.on("request", (incoming, outgoing) => {
        void answering(requestFrom(incoming, origin)).then(async (answered) => {
          const cookies = answered.headers.getSetCookie();
          const headers = Object.fromEntries(answered.headers);
          const written = cookies.length > 0 ? { ...headers, "set-cookie": cookies } : headers;
          outgoing.writeHead(answered.status, written);
          outgoing.end(Buffer.from(await answered.arrayBuffer()));
        });
      });
    },
  };
}

/** Stands in for Cloudflare Tunnel: names under example.com, over HTTPS, that lead to ports of this machine. */
export async function localTunnels(folder: string) {
  const ports = new Map<string, number>();
  const off = new Set<string>();
  const isUp = (host: string) => ports.has(host) && !off.has(host);

  const [key, cert] = [join(folder, "tunnels-key.pem"), join(folder, "tunnels-cert.pem")];
  const kind = ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes"];
  const written = ["-keyout", key, "-out", cert, "-days", "30", "-subj", "/CN=example.com"];
  execFileSync("openssl", ["req", "-x509", ...kind, ...written], { stdio: "pipe" });

  function passOn(incoming: IncomingMessage, outgoing: ServerResponse, host: string) {
    if (!isUp(host)) return void outgoing.writeHead(530).end("error code: 1033");
    const { method, url: path } = incoming;
    const headers = { ...incoming.headers, host, "x-forwarded-proto": "https" };
    const inside = request(
      { host: "127.0.0.1", port: ports.get(host), method, path, headers },
      (answered) => {
        outgoing.writeHead(answered.statusCode ?? 502, answered.headers);
        answered.pipe(outgoing);
      },
    );
    inside.on("error", () => outgoing.destroy());
    outgoing.on("close", () => inside.destroy());
    incoming.pipe(inside);
  }

  const front = createSecureServer({ key: readFileSync(key), cert: readFileSync(cert) });
  front.on("request", (incoming, outgoing) =>
    passOn(incoming, outgoing, incoming.headers.host ?? ""),
  );
  const forDevices: (() => void)[] = [];
  const port = await listen(front, 0);

  return {
    hosts: () => [...ports.keys()],
    isUp,
    turn(host: string, way: "on" | "off") {
      if (way === "off") off.add(host);
      else off.delete(host);
    },
    tunnels: {
      requireInstalled: async () => {},
      open({ host }: { host: string }, door: number) {
        ports.set(host, door);
        return { stop: () => void ports.delete(host) };
      },
    },
    chromiumArguments: [
      `--host-resolver-rules=MAP *.example.com 127.0.0.1:${port}`,
      "--ignore-certificate-errors",
    ],
    /** Answers for one of the names at http://localhost, for an emulator that can't resolve it. */
    async forDevice(host: string, devicePort: number) {
      const server = createServer((incoming, outgoing) => {
        if (incoming.headers.origin === origin) incoming.headers.origin = `https://${host}`;
        passOn(incoming, outgoing, host);
      });
      const origin = `http://localhost:${await listen(server, devicePort)}`;
      forDevices.push(stopper(server));
      return origin;
    },
    stop() {
      for (const stop of [stopper(front), ...forDevices]) stop();
    },
  };
}
