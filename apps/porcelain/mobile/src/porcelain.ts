import { createPorcelainClient, createPorcelainQueries } from "@porcelain/client";
import { accountServer } from "@porcelain/contracts";
import { accountFetch, phoneUserAgent, type SessionStore } from "@quintal/auth/client";
import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import { drafts, session } from "./kept.ts";

export const queries = createPorcelainQueries();

export const address = process.env.EXPO_PUBLIC_PORCELAIN_ACCOUNT ?? accountServer;

const store: SessionStore = {
  get: session.saved,
  async set(token) {
    if (token !== null) return session.save(token);
    await Promise.all([session.forget(), drafts.forget()]);
    queries.clear();
  },
};

const send = accountFetch({
  fetch,
  session: store,
  userAgent: phoneUserAgent("Porcelain", Platform),
});

export const porcelain = createPorcelainClient(address, {
  session: store,
  fetch: async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("origin", address);
    const answered = await send(input, { ...init, headers });
    if (answered.status === 401 && session.current()) {
      await session.forget();
      queries.clear();
    }
    return answered;
  },
});
