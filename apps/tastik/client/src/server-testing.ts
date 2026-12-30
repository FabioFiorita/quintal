import type { ListKind } from "@tastik/contracts";
import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, beforeEach, expect } from "vitest";
import type { TastikClient } from "./client.ts";
import { createTastikClient } from "./features/lists/adapters/http.ts";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;
type Limits = ReturnType<NonNullable<NonNullable<Parameters<typeof createTestApp>[0]>["limits"]>>;
type ClientOptions = Partial<Parameters<typeof createTastikClient>[1]>;

export const url = "http://tastik.test";
export const password = "correct horse battery";
export const start = "2026-01-01T00:00:00.000Z";
export const later = "2026-01-01T00:00:05.000Z";
export const missing = "00000000-0000-4000-8000-999999999999";

export const testLimits = {
  listsPerAccount: 5,
  itemsPerList: 5,
  tagsPerList: 3,
  searchResults: 50,
  collaboratorsPerList: 2,
};

/** One real server for a spec file, emptied before each test. */
export function tastikServer(limits: Limits = testLimits) {
  let app: TestApp;
  let ids = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
  const world = {
    now: start,
    limits,
    get app() {
      return app;
    },
    device: (options: ClientOptions = {}) =>
      createTastikClient(url, {
        fetch: app.fetch,
        session: memorySessionStore(),
        newId,
        openLiveSocket: app.openLiveSocket,
        ...options,
      }),
    async signUp(email = "owner@example.com", options: ClientOptions = {}) {
      const client = world.device(options);
      const { account } = await client.signUp({ email, password });
      return { client, accountId: account.id };
    },
    async verify(email: string) {
      const answer = await app.fetch(app.lastEmail(email, "verify_email")?.link ?? "");
      expect(answer.status).toBeLessThan(400);
    },
    async person(email: string, name: string) {
      const { client } = await world.signUp(email);
      await world.verify(email);
      await client.changeName({ name });
      return client;
    },
    async lapse(person: TastikClient, stillSubscribed: readonly TastikClient[] = []) {
      app.store.subscribeEveryone = false;
      app.store.subscribers.delete(await idOf(person));
      for (const client of stillSubscribed) app.store.subscribe(await idOf(client));
      await person.subscription();
    },
  };
  beforeAll(async () => {
    app = await createTestApp({ now: () => world.now, limits: () => world.limits });
  });
  beforeEach(async () => {
    ids = 0;
    world.now = start;
    world.limits = limits;
    await app.reset();
  });
  afterAll(async () => app?.dispose());
  return world;
}

export async function idOf(client: TastikClient) {
  return (await client.session())!.account.id;
}

export function aListOf(client: TastikClient, kind: ListKind, name = `A ${kind} list`) {
  return client.createList({ id: client.newId(), name, kind });
}

export function attach(
  client: TastikClient,
  item: { listId: string; id: string },
  name: string,
  content: number | BlobPart = 5,
  type = "image/png",
) {
  const bytes = typeof content === "number" ? new Uint8Array(content).fill(7) : content;
  const file = new Blob([bytes], { type });
  return client.addAttachment(item.listId, item.id, { id: client.newId(), name, file });
}

export function watch(client: TastikClient, listId: string) {
  let heard = 0;
  let ended = false;
  const waiting = new Set<{ count: number; resolve: () => void }>();
  const stop = client.watchList(listId, {
    changed() {
      heard += 1;
      for (const entry of waiting) {
        if (heard < entry.count) continue;
        waiting.delete(entry);
        entry.resolve();
      }
    },
    ended() {
      ended = true;
    },
  });
  return {
    stop,
    heard: () => heard,
    ended: () => ended,
    until: (count: number) =>
      new Promise<void>((resolve) => {
        if (heard >= count) resolve();
        else waiting.add({ count, resolve });
      }),
  };
}
