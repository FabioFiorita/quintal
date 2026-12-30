import type { IncomingMessage, ServerResponse } from "node:http";
import { sandboxHeader, sandboxNowHeader, sandboxesPath } from "./address.pure.ts";

export interface SandboxSettings {
  readonly origin: string;
  readonly now: () => string;
}

export interface Sandbox {
  readonly fetch: (request: Request) => Promise<Response>;
  readonly commands: Readonly<Record<string, (...args: never[]) => unknown>>;
  readonly dispose: () => Promise<unknown>;
}

export type OpenSandbox<Opened extends Sandbox = Sandbox> = (
  settings: SandboxSettings,
) => Promise<Opened>;

const sandboxesKept = 64;

function answerWith(result: unknown) {
  return Response.json({ result: result ?? null });
}

function sandboxHost(open: OpenSandbox) {
  const sandboxes = new Map<string, { sandbox: Sandbox; clock: { now: string } }>();

  async function start(origin: string) {
    const clock = { now: new Date().toISOString() };
    const sandbox = await open({ origin, now: () => clock.now });
    const id = crypto.randomUUID();
    sandboxes.set(id, { sandbox, clock });
    const [oldest] = sandboxes;
    if (oldest && sandboxes.size > sandboxesKept) {
      sandboxes.delete(oldest[0]);
      await oldest[1].sandbox.dispose();
    }
    return id;
  }

  return async function answer(request: Request): Promise<Response | undefined> {
    const { origin, pathname } = new URL(request.url);
    const id = request.headers.get(sandboxHeader);
    const asked = pathname === sandboxesPath;
    if (id === null) return asked ? answerWith(await start(origin)) : undefined;
    const found = sandboxes.get(id);
    if (!found) return Response.json({ error: `Sandbox ${id} is gone.` }, { status: 410 });
    sandboxes.delete(id);
    sandboxes.set(id, found);
    found.clock.now = request.headers.get(sandboxNowHeader) ?? new Date().toISOString();
    if (!asked) return found.sandbox.fetch(request);
    const { command, args } = (await request.json()) as { command: string; args: never[] };
    const run = found.sandbox.commands[command];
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

export function serveSandboxes(open: () => Promise<OpenSandbox>) {
  let host: Promise<ReturnType<typeof sandboxHost>> | undefined;
  return {
    name: "quintal-sandboxes",
    configureServer(server: {
      middlewares: {
        use: (
          serve: (incoming: IncomingMessage, outgoing: ServerResponse, next: Next) => void,
        ) => void;
      };
    }) {
      server.middlewares.use((incoming, outgoing, next) => {
        if (incoming.url !== sandboxesPath && incoming.headers[sandboxHeader] === undefined) {
          return next();
        }
        host ??= open().then(sandboxHost);
        void Promise.all([host, requestFrom(incoming)])
          .then(([answer, request]) => answer(request))
          .then((answered) => (answered ? send(answered, outgoing) : next()))
          .catch(next);
      });
    },
  };
}
