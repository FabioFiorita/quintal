import { askSandbox, asking, newSandbox, withFaults } from "@quintal/api/sandbox/client";
import type { SignedInSandbox } from "@quintal/api/sandbox/host";
import type { AccountClient } from "../client/account.ts";
import { memorySessionStore, type SessionStore } from "../client/session-store.ts";
import type { AccountCommands, SandboxPerson } from "./commands.ts";

export type { SandboxPerson } from "./commands.ts";

export interface Reach {
  readonly fetch: typeof fetch;
  readonly session?: SessionStore;
  readonly sandbox?: string;
}

const withoutCookies = (reach: typeof fetch) =>
  ((input, init) => reach(input, { ...init, credentials: "omit" })) satisfies typeof fetch;

export interface ConnectOptions<Client> extends Partial<Reach> {
  readonly host: string;
  readonly connect: (reach: Reach) => Client;
}

export function connectSandbox<Client extends AccountClient, Own>({
  host,
  fetch: reach = fetch,
  session,
  sandbox,
  connect,
}: ConnectOptions<Client>) {
  const place = { host, fetch: reach, sandbox, connect };
  const ask = asking<AccountCommands>(place);
  const own = connect({ fetch: reach, session, sandbox });
  return {
    ...withFaults(reach, (send) => connect({ fetch: send, session, sandbox })),
    ask: asking<Own>(place),
    place,
    signedInEmail: async () => (await own.session())?.account.email,
    anotherDevice: () =>
      connect({ fetch: withoutCookies(reach), session: memorySessionStore(), sandbox }),
    lastEmail: (...email: Parameters<AccountCommands["lastEmail"]>) => ask("lastEmail", ...email),
    idToken: (...identity: Parameters<AccountCommands["idToken"]>) => ask("idToken", ...identity),
    authenticatorCode: () => ask("authenticatorCode"),
    openLink: (link: string) => ask("openLink", link),
  };
}

export async function joinSandbox<
  Client extends AccountClient,
  Own,
  Person extends SandboxPerson = SandboxPerson,
>(place: ConnectOptions<Client> & Reach, person: Person) {
  const token = await askSandbox(place.host, place.fetch, "begin", [person]);
  const session = memorySessionStore(token as string | null);
  return connectSandbox<Client, Own>({ ...place, fetch: withoutCookies(place.fetch), session });
}

export type SandboxOptions<Client, Person = SandboxPerson> = Person & {
  readonly host: string;
  readonly fetch?: typeof fetch;
  readonly now?: () => string;
  readonly signedIn?: boolean;
  readonly connect: (reach: Reach) => Client;
};

export async function openSandbox<
  Client extends AccountClient,
  Own,
  Person extends SandboxPerson = SandboxPerson,
>({
  host,
  fetch: send = fetch,
  now = () => new Date().toISOString(),
  signedIn = true,
  connect,
  ...person
}: SandboxOptions<Client, Person>) {
  const { id, fetch: reach } = await newSandbox({ host, fetch: send }, now);
  const session = memorySessionStore();
  const place = { host, fetch: reach, session, sandbox: id, connect };
  const sandbox = connectSandbox<Client, Own>(place);
  const token = (await askSandbox(host, reach, "begin", [person])) as string | null;
  if (signedIn) await session.set(token);
  return { ...sandbox, opened: { id, session: token } satisfies SignedInSandbox };
}
