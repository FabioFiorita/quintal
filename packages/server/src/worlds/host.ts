import type { IncomingMessage, ServerResponse } from "node:http";
import { worldHeader, worldNowHeader, worldsPath } from "./address.pure.ts";

export interface WorldSettings {
  readonly origin: string;
  readonly now: () => string;
}

export interface World {
  readonly fetch: (request: Request) => Promise<Response>;
  readonly commands: Readonly<Record<string, (...args: never[]) => unknown>>;
  readonly dispose: () => Promise<unknown>;
}

export type OpenWorld<Opened extends World = World> = (settings: WorldSettings) => Promise<Opened>;

const worldsKept = 64;

function answerWith(result: unknown) {
  return Response.json({ result: result ?? null });
}

export function worldHost(open: OpenWorld) {
  const worlds = new Map<string, { world: World; clock: { now: string } }>();

  async function start(origin: string) {
    const clock = { now: new Date().toISOString() };
    const world = await open({ origin, now: () => clock.now });
    const id = crypto.randomUUID();
    worlds.set(id, { world, clock });
    const [oldest] = worlds;
    if (oldest && worlds.size > worldsKept) {
      worlds.delete(oldest[0]);
      await oldest[1].world.dispose();
    }
    return id;
  }

  return async function answer(request: Request): Promise<Response | undefined> {
    const { origin, pathname } = new URL(request.url);
    const id = request.headers.get(worldHeader);
    const asked = pathname === worldsPath;
    if (id === null) return asked ? answerWith(await start(origin)) : undefined;
    const found = worlds.get(id);
    if (!found) return Response.json({ error: `World ${id} is gone.` }, { status: 410 });
    worlds.delete(id);
    worlds.set(id, found);
    found.clock.now = request.headers.get(worldNowHeader) ?? new Date().toISOString();
    if (!asked) return found.world.fetch(request);
    const { command, args } = (await request.json()) as { command: string; args: never[] };
    const run = found.world.commands[command];
    if (!run) return Response.json({ error: `There is no command ${command}.` }, { status: 404 });
    try {
      return answerWith(await run(...args));
    } catch (error) {
      return Response.json({ error: String(error) }, { status: 500 });
    }
  };
}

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

export function serveWorlds(open: () => Promise<OpenWorld>) {
  let host: Promise<ReturnType<typeof worldHost>> | undefined;
  return {
    name: "quintal-worlds",
    configureServer(server: {
      middlewares: {
        use: (
          serve: (incoming: IncomingMessage, outgoing: ServerResponse, next: Next) => void,
        ) => void;
      };
    }) {
      server.middlewares.use((incoming, outgoing, next) => {
        if (incoming.url !== worldsPath && incoming.headers[worldHeader] === undefined) {
          return next();
        }
        host ??= open().then(worldHost);
        void Promise.all([host, requestFrom(incoming)])
          .then(([answer, request]) => answer(request))
          .then((answered) => (answered ? send(answered, outgoing) : next()))
          .catch(next);
      });
    },
  };
}
