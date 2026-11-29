import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, test } from "vitest";
import type { HelloClient } from "./client.ts";
import { HelloApiError } from "./errors.ts";
import type { HelloClientSources } from "./local.ts";
import { createGreetingMutationOptions, greetingsQueryOptions } from "./queries.ts";

export function testHelloClient(
  name: string,
  freshClient: (sources: HelloClientSources) => HelloClient | Promise<HelloClient>,
) {
  describe(name, () => {
    const start = "2026-01-01T00:00:00.000Z";
    let now: string;
    let client: HelloClient;

    beforeEach(async () => {
      let sequence = 0;
      now = start;
      client = await freshClient({
        now: () => now,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
    });

    test("starts empty, then returns the persisted and normalized greeting", async () => {
      expect(await client.listGreetings()).toEqual([]);
      const greeting = await client.createGreeting({ name: "  Ada \t Lovelace  " });
      expect(greeting).toEqual({
        id: "00000000-0000-4000-8000-000000000001",
        name: "Ada Lovelace",
        message: "Hello, Ada Lovelace!",
        createdAt: start,
      });
      expect(await client.listGreetings()).toEqual([greeting]);
    });

    test.each([" \t ", "a".repeat(81)])("rejects a name outside the valid length", async (name) => {
      const creation = client.createGreeting({ name });
      await expect(creation).rejects.toBeInstanceOf(HelloApiError);
      await expect(creation).rejects.toMatchObject({
        status: 400,
        body: { error: "invalid_greeting" },
      });
      expect(await client.listGreetings()).toEqual([]);
    });

    test("returns only the newest 50, putting later inserts first for equal timestamps", async () => {
      now = "2026-01-01T00:00:01.000Z";
      const latest = "a".repeat(80);
      await client.createGreeting({ name: latest });
      now = start;
      const names = Array.from({ length: 50 }, (_, i) => `Guest ${i}`);
      for (const name of names) await client.createGreeting({ name });
      expect((await client.listGreetings()).map((greeting) => greeting.name)).toEqual([
        latest,
        ...names.slice(1).reverse(),
      ]);
    });

    test("invalidates the cached list after a successful mutation", async () => {
      const queryClient = new QueryClient();
      try {
        const list = greetingsQueryOptions(client);
        expect(await queryClient.fetchQuery(list)).toEqual([]);
        expect(queryClient.getQueryState(list.queryKey)?.isInvalidated).toBe(false);
        const mutation = queryClient
          .getMutationCache()
          .build(queryClient, createGreetingMutationOptions(client));
        const greeting = await mutation.execute({ name: "Grace Hopper" });
        expect(queryClient.getQueryState(list.queryKey)?.isInvalidated).toBe(true);
        expect(await queryClient.fetchQuery(list)).toEqual([greeting]);
      } finally {
        queryClient.clear();
      }
    });
  });
}
