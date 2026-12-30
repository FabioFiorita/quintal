import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll } from "vitest";
import { createTastikClient } from "../../lists/adapters/http.ts";
import type { TastikClientSources } from "../../lists/adapters/client-testing.ts";
import { testWidgetSnapshot } from "./testing.ts";

let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: TastikClientSources;

beforeAll(async () => {
  server = await createTestApp({ now: () => sources.now(), limits: () => sources.limits });
});

afterAll(async () => server?.dispose());

testWidgetSnapshot("HTTP widget snapshot with local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return {
    async person(email, name) {
      const client = createTastikClient("http://tastik.test", {
        fetch: server.fetch,
        session: memorySessionStore(),
        newId: () => sources.newId(),
      });
      await client.signUp({ email, password: "correct horse battery" });
      await server.fetch(server.lastEmail(email, "verify_email")?.link ?? "");
      await client.changeName({ name });
      return client;
    },
    async lapse(person, stillSubscribed) {
      server.store.subscribeEveryone = false;
      server.store.subscribers.delete((await person.session())!.account.id);
      for (const client of stillSubscribed) {
        server.store.subscribe((await client.session())!.account.id);
      }
      await person.subscription();
    },
  };
});
