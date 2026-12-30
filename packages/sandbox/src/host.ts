import { sandboxHeader, sandboxNowHeader, sandboxParameter, sandboxPath } from "./address.pure.ts";

export interface SandboxSettings {
  readonly origin: string;
  readonly now: () => string;
}

export interface SocketEvents {
  open(): void;
  message(data: unknown): void;
  close(): void;
}

export interface Sandbox {
  readonly openSocket?: (url: string, events: SocketEvents) => { close(): void };
  readonly fetch: (request: Request) => Promise<Response>;
  readonly commands: Readonly<Record<string, (...args: never[]) => unknown>>;
  readonly dispose: () => Promise<unknown>;
}

export type OpenSandbox<Opened extends Sandbox = Sandbox> = (
  settings: SandboxSettings,
) => Promise<Opened>;

export interface SignedInSandbox {
  readonly id: string;
  readonly session: string | null;
}

export type OpenSamples<About> = (host: string, about: About) => Promise<SignedInSandbox>;

export interface HostCommands<About = unknown> {
  samples(about: About): Promise<SignedInSandbox>;
  startOver(): Promise<void>;
}

const sandboxesKept = 64;

const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

const answerWith = (result: unknown) => Response.json({ result: result ?? null }, { headers });

const problem = (status: number, error: string) => Response.json({ error }, { status, headers });

export function sandboxHost<About>(open: OpenSandbox, openSamples?: OpenSamples<About>) {
  const sandboxes = new Map<string, { sandbox: Sandbox; clock: { now: string | null } }>();
  let samples: Promise<SignedInSandbox> | undefined;
  let samplesId: string | undefined;

  async function start(origin: string) {
    const clock = { now: null as string | null };
    const sandbox = await open({ origin, now: () => clock.now ?? new Date().toISOString() });
    const id = crypto.randomUUID();
    sandboxes.set(id, { sandbox, clock });
    const oldest = [...sandboxes.keys()].find((kept) => kept !== samplesId);
    if (oldest !== undefined && sandboxes.size > sandboxesKept) await end(oldest);
    return id;
  }

  async function end(id: string) {
    const ended = sandboxes.get(id);
    sandboxes.delete(id);
    await ended?.sandbox.dispose();
  }

  const hostCommands = (origin: string): HostCommands<About> => ({
    async samples(about) {
      if (!openSamples) throw new Error("This server has no sample data.");
      samples ??= openSamples(origin, about);
      const opened = await samples;
      samplesId = opened.id;
      return opened;
    },
    async startOver() {
      const before = samplesId;
      samples = undefined;
      samplesId = undefined;
      if (before !== undefined) await end(before);
    },
  });

  async function run(commands: Sandbox["commands"], { command, args }: Asked) {
    const chosen = commands[command];
    if (!chosen)
      return problem(
        404,
        `There is no command ${command}. Use ${Object.keys(commands).join(", ")}.`,
      );
    try {
      return answerWith(await chosen(...args));
    } catch (error) {
      return problem(500, String(error));
    }
  }

  async function answer(request: Request): Promise<Response | undefined> {
    const { origin, pathname } = new URL(request.url);
    if (pathname === sandboxPath && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    const asked =
      pathname === sandboxPath ? ((await request.json()) as Asked | undefined) : undefined;
    const named = request.headers.get(sandboxHeader);
    if (named === null) {
      if (asked?.command === "open") return answerWith(await start(origin));
      const commands = hostCommands(origin);
      if (asked && asked.command in commands) return run({ ...commands }, asked);
    }
    const id = named ?? samplesId;
    if (id === undefined) return asked ? problem(409, "Ask for the samples first.") : undefined;
    const found = sandboxes.get(id);
    if (!found) return problem(410, `Sandbox ${id} is gone.`);
    sandboxes.delete(id);
    sandboxes.set(id, found);
    found.clock.now = request.headers.get(sandboxNowHeader);
    return asked ? run(found.sandbox.commands, asked) : found.sandbox.fetch(request);
  }

  return {
    answer,
    openSocket(url: string, events: SocketEvents) {
      const id = new URL(url).searchParams.get(sandboxParameter) ?? samplesId;
      const found = id === undefined ? undefined : sandboxes.get(id);
      return found?.sandbox.openSocket?.(url, events);
    },
  };
}

export interface Asked {
  readonly command: string;
  readonly args: never[];
}
