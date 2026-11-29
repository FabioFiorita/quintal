import { createTestApp } from "@hello/server/testing";
import { QueryClient } from "@tanstack/react-query";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import {
  createGreetingMutationOptions,
  createHelloClient,
  greetingsQueryOptions,
  HelloApiError,
  HelloContractError,
} from "./index.ts";

const url = "http://hello.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let client: ReturnType<typeof createHelloClient>;

beforeAll(async () => {
  server = await createTestApp();
  server.app.get("/broken/greetings", (context) => context.json([{ name: "Ada" }]));
  client = createHelloClient(url, { fetch: server.fetch });
});

beforeEach(async () => server.reset());
afterAll(async () => server?.dispose());

test("starts with an empty list and returns the normalized greeting after creating it", async () => {
  expect(await client.listGreetings()).toEqual([]);

  const greeting = await client.createGreeting({ name: "  Ada \t Lovelace  " });
  expect(greeting).toMatchObject({ name: "Ada Lovelace", message: "Hello, Ada Lovelace!" });
  expect(await client.listGreetings()).toEqual([greeting]);
});

test("rejects an invalid name with the parsed HTTP error", async () => {
  const creation = client.createGreeting({ name: "" });
  await expect(creation).rejects.toBeInstanceOf(HelloApiError);
  await expect(creation).rejects.toMatchObject({
    status: 400,
    body: { error: "invalid_greeting" },
  });
  expect(await client.listGreetings()).toEqual([]);
});

test("rejects a successful JSON response whose body violates the contract", async () => {
  const brokenClient = createHelloClient(`${url}/broken`, { fetch: server.fetch });
  const result = brokenClient.listGreetings();

  await expect(result).rejects.toBeInstanceOf(HelloContractError);
  await expect(result).rejects.toMatchObject({ status: 200 });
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
