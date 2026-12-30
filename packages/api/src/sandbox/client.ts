import { sandboxHeader, sandboxNowHeader, sandboxParameter, sandboxPath } from "./address.pure.ts";

export type { SignedInSandbox } from "./host.ts";

export type Ask<Known> = <Name extends keyof Known & string>(
  command: Name,
  ...args: Known[Name] extends (...args: infer Args) => unknown ? Args : never
) => Promise<Known[Name] extends (...args: never[]) => infer Result ? Awaited<Result> : never>;

export async function askSandbox(
  host: string,
  send: typeof fetch = fetch,
  name: string,
  args: unknown[],
) {
  const response = await send(`${host}${sandboxPath}`, {
    method: "POST",
    body: JSON.stringify({ command: name, args: args.filter((arg) => arg !== undefined) }),
  });
  const { result, error } = (await response.json()) as { result?: unknown; error?: string };
  if (error !== undefined) throw new Error(error);
  return result;
}

export interface SandboxPlace {
  readonly host: string;
  readonly fetch: typeof fetch;
}

export function asking<Commands>({ host, fetch: send }: SandboxPlace) {
  const ask = (name: string, ...args: unknown[]) => askSandbox(host, send, name, args);
  return ask as Ask<Commands>;
}

export function socketInSandbox(address: string, { sandbox }: { readonly sandbox?: string }) {
  const url = new URL(address);
  if (sandbox !== undefined) url.searchParams.set(sandboxParameter, sandbox);
  return url.toString();
}

export async function newSandbox({ host, fetch: send }: SandboxPlace, now: () => string) {
  const id = (await askSandbox(host, send, "open", [])) as string;
  const reach = (async (input, init) => {
    const request = new Request(input, { ...init, cache: "no-store" });
    request.headers.set(sandboxHeader, id);
    request.headers.set(sandboxNowHeader, now());
    return send(request);
  }) satisfies typeof fetch;
  return { id, fetch: reach };
}

type Fault = (send: () => Promise<Response>) => Promise<Response>;

function responseFor(error: Error) {
  if ("status" in error && "body" in error && typeof error.status === "number") {
    return Response.json(error.body, { status: error.status });
  }
  throw error;
}

export function withFaults<Client extends object>(
  send: typeof fetch,
  connect: (send: typeof fetch) => Client,
) {
  const next = new Map<PropertyKey, Fault>();
  function setNext(operation: PropertyKey, fault: Fault) {
    if (next.has(operation)) throw new Error(`A ${String(operation)} control is already queued.`);
    next.set(operation, fault);
  }
  const client = new Proxy(connect(send), {
    get(target, operation) {
      const value: unknown = Reflect.get(target, operation);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        const fault = next.get(operation);
        next.delete(operation);
        if (!fault) return value.apply(target, args) as unknown;
        const faulty = connect((input, init) => fault(() => send(input, init)));
        const call = Reflect.get(faulty, operation) as (...given: unknown[]) => unknown;
        return call.apply(faulty, args);
      };
    },
  });
  return {
    client,
    holdNext(operation: keyof Client) {
      const held = Promise.withResolvers<Error | undefined>();
      setNext(operation, async (answer) => {
        const error = await held.promise;
        return error ? responseFor(error) : answer();
      });
      return (error?: Error) => held.resolve(error);
    },
    failNext: (operation: keyof Client, error: Error) =>
      setNext(operation, async () => responseFor(error)),
  };
}
