import { createHelloClient, HelloContractError } from "@hello/client";
import { createLocalHelloClient, type HelloClientSources } from "@hello/client/local";
import { testHelloClient } from "@hello/client/testing";
import { createTestApp } from "@hello/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";

const url = "http://hello.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let sources: HelloClientSources;

beforeAll(async () => {
  server = await createTestApp({ now: () => sources.now(), newId: () => sources.newId() });
  server.app.get("/broken/greetings", (context) => context.json([{ name: "Ada" }]));
});

afterAll(async () => server?.dispose());

testHelloClient("HTTP client with local D1", async (nextSources) => {
  sources = nextSources;
  await server.reset();
  return createHelloClient(url, { fetch: server.fetch });
});

testHelloClient("in-memory client", createLocalHelloClient);

test("detects invalid response bodies at the HTTP boundary", async () => {
  const brokenClient = createHelloClient(`${url}/broken`, { fetch: server.fetch });
  const result = brokenClient.listGreetings();
  await expect(result).rejects.toBeInstanceOf(HelloContractError);
  await expect(result).rejects.toMatchObject({ status: 200 });
});

test("a held call has no effect until released", async () => {
  const client = createLocalHelloClient();
  const release = client.holdNext("createGreeting");
  const creation = client.createGreeting({ name: "Ada" });

  expect(await client.listGreetings()).toEqual([]);
  release();
  const greeting = await creation;
  expect(await client.listGreetings()).toEqual([greeting]);
});

test("fails exactly the next call to the selected operation", async () => {
  const client = createLocalHelloClient();
  const error = new Error("List unavailable");
  client.failNext("listGreetings", error);
  const greeting = await client.createGreeting({ name: "Ada" });

  await expect(client.listGreetings()).rejects.toBe(error);
  expect(await client.listGreetings()).toEqual([greeting]);
});
