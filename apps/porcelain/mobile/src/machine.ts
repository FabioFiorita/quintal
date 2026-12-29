import {
  createPorcelainClient,
  createPorcelainQueries,
  type PorcelainClient,
} from "@porcelain/client";
import { createAccountClient, refusedWith } from "@porcelain/client/account";
import { accountServer } from "@porcelain/contracts";
import { accountFetch, phoneUserAgent, type SessionStore } from "@quintal/auth/client";
import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import { connection, drafts, session, type Connection } from "./kept.ts";
import { throughTheDoor } from "./visit.ts";

export const queries = createPorcelainQueries();

const accountAddress = process.env.EXPO_PUBLIC_PORCELAIN_ACCOUNT ?? accountServer;

let arriving: string | null = null;

const sessionStore: SessionStore = {
  get: () => arriving ?? session.saved(),
  set: async (token) => {
    arriving = token;
    if (token === null) await Promise.all([session.forget(), forgetMachine()]);
  },
};

export async function keepSession() {
  if (arriving !== null) await session.save(arriving);
  arriving = null;
}

const send = accountFetch({
  fetch,
  session: sessionStore,
  userAgent: phoneUserAgent("Porcelain", Platform),
});

export const account = createAccountClient(accountAddress, {
  session: sessionStore,
  fetch: async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("origin", accountAddress);
    const answered = await send(input, { ...init, headers });
    if (answered.status === 401 && session.current()) {
      await session.forget();
      queries.clear();
    }
    return answered;
  },
});

async function askToOpen(computerId: string) {
  try {
    return await account.openComputer(computerId);
  } catch (error) {
    if (refusedWith(error, "not_found")) await connection.forget();
    throw error;
  }
}

const clients = new WeakMap<Connection, PorcelainClient>();

export function clientFor(found: Connection) {
  const known = clients.get(found);
  if (known) return known;
  const { address } = found;
  const client = createPorcelainClient(
    "token" in found
      ? { ...found, fetch }
      : {
          address,
          fetch: throughTheDoor({ address, fetch, askToOpen: () => askToOpen(found.computerId) }),
        },
  );
  clients.set(found, client);
  return client;
}

export async function connectTo(found: Connection) {
  await clientFor(found).machine();
  await connection.save(found);
}

export async function openComputer(computerId: string) {
  const { origin: address } = new URL(await askToOpen(computerId));
  await connectTo({ address, computerId });
  void queries.resetQueries();
}

export async function forgetMachine() {
  await Promise.all([connection.forget(), drafts.forget()]);
  queries.clear();
}
