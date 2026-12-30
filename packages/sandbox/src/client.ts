import { memorySessionStore, type AccountClient, type SessionStore } from "@quintal/auth/client";
import type { SocialIdentity } from "@quintal/auth/client/local";
import type { SocialProvider } from "@quintal/auth/contracts";
import type { AccountEmail } from "@quintal/auth/server";
import { sandboxHeader, sandboxNowHeader, sandboxPath } from "./address.pure.ts";
import type { Beginning, Plan, SandboxCommands } from "./commands.ts";
import type { SignedInSandbox } from "./host.ts";

export type { Beginning, Plan } from "./commands.ts";
export type { SignedInSandbox } from "./host.ts";

type Ask<Known> = <Name extends keyof Known & string>(
  command: Name,
  ...args: Known[Name] extends (...args: infer Args) => unknown ? Args : never
) => Promise<Known[Name] extends (...args: never[]) => infer Result ? Awaited<Result> : never>;

export interface Reach {
  readonly fetch: typeof fetch;
  readonly session: SessionStore;
}

type Fault = (send: () => Promise<Response>) => Promise<Response>;

function responseFor(error: Error) {
  if ("status" in error && "body" in error && typeof error.status === "number") {
    return Response.json(error.body, { status: error.status });
  }
  throw error;
}

function faults() {
  const next = new Map<PropertyKey, Fault>();
  function setNext(operation: PropertyKey, fault: Fault) {
    if (next.has(operation)) throw new Error(`A ${String(operation)} control is already queued.`);
    next.set(operation, fault);
  }
  return {
    take(operation: PropertyKey) {
      const fault = next.get(operation);
      next.delete(operation);
      return fault;
    },
    hold(operation: PropertyKey) {
      const held = Promise.withResolvers<void>();
      setNext(operation, (send) => held.promise.then(send));
      return () => held.resolve();
    },
    fail(operation: PropertyKey, error: Error) {
      setNext(operation, async () => responseFor(error));
    },
  };
}

export async function askSandbox(host: string, reach: typeof fetch, name: string, args: unknown[]) {
  const response = await reach(`${host}${sandboxPath}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: name, args: args.filter((arg) => arg !== undefined) }),
  });
  const { result, error } = (await response.json()) as { result?: unknown; error?: string };
  if (error !== undefined) throw new Error(error);
  return result;
}

export function connectSandbox<Client extends AccountClient, Product>({
  host,
  fetch: reach,
  session,
  connect,
}: Reach & { readonly host: string; readonly connect: (reach: Reach) => Client }) {
  const command = (name: string, ...args: unknown[]) => askSandbox(host, reach, name, args);
  const ask = command as Ask<SandboxCommands>;
  const controls = faults();
  const client = new Proxy(connect({ fetch: reach, session }), {
    get(target, operation) {
      const value: unknown = Reflect.get(target, operation);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        const fault = controls.take(operation);
        if (!fault) return value.apply(target, args) as unknown;
        const faulty = connect({
          fetch: (input, init) => fault(() => reach(input, init)),
          session,
        });
        const call = Reflect.get(faulty, operation) as (...given: unknown[]) => unknown;
        return call.apply(faulty, args);
      };
    },
  });
  return {
    ask: command as Ask<Product>,
    client,
    anotherDevice: () => connect({ fetch: reach, session: memorySessionStore() }),
    holdNext: (operation: keyof Client) => controls.hold(operation),
    failNext: (operation: keyof Client, error: Error) => controls.fail(operation, error),
    subscribe: (plan?: Plan) => ask("subscribe", plan),
    lapse: (before?: { hadPlan?: boolean }) => ask("lapse", before),
    lastEmail: (email: string, kind: AccountEmail["kind"]) => ask("lastEmail", email, kind),
    idToken: (provider: SocialProvider, identity: SocialIdentity) =>
      ask("idToken", provider, identity),
    authenticatorCode: () => ask("authenticatorCode"),
    openLink: (link: string) => ask("openLink", link),
    ai: {
      answer: (...answers: unknown[]) => ask("aiAnswer", ...answers),
      breakDown: (broken: boolean) => ask("aiBreakDown", broken),
    },
  };
}

export interface SandboxOptions<Client> extends Beginning {
  readonly host: string;
  readonly fetch?: typeof fetch;
  readonly now?: () => string;
  readonly signedIn?: boolean;
  readonly connect: (reach: Reach) => Client;
}

export async function openSandbox<Client extends AccountClient, Product>({
  host,
  fetch: send = fetch,
  now = () => new Date().toISOString(),
  signedIn = true,
  connect,
  ...beginning
}: SandboxOptions<Client>) {
  const id = (await askSandbox(host, send, "open", [])) as string;
  const reach = (async (input, init) => {
    const request = new Request(input, { ...init, cache: "no-store" });
    request.headers.set(sandboxHeader, id);
    request.headers.set(sandboxNowHeader, now());
    return send(request);
  }) satisfies typeof fetch;
  const session = memorySessionStore();
  const sandbox = connectSandbox<Client, Product>({ host, fetch: reach, session, connect });
  const token = (await askSandbox(host, reach, "begin", [beginning])) as string | null;
  if (signedIn) await session.set(token);
  return { ...sandbox, opened: { id, session: token } satisfies SignedInSandbox };
}
