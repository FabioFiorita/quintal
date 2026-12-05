import { memorySessionStore } from "@quintal/auth/client";
import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, beforeEach, expect } from "vitest";
import { createTastikClient } from "../../lists/adapters/http.ts";
import { testConnectedAssistants } from "./testing.ts";

const url = "http://tastik.test";
let server: Awaited<ReturnType<typeof createTestApp>>;
let now = () => "2026-01-01T00:00:00.000Z";

beforeAll(async () => {
  server = await createTestApp({ now: () => now() });
});

beforeEach(async () => {
  await server.reset();
  server.store.subscribeEveryone = false;
});

afterAll(async () => server?.dispose());

testConnectedAssistants("HTTP connected assistants with local D1", async (clock) => {
  now = clock;
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session: memorySessionStore(),
  });
  await client.signUp({ email: "owner@example.com", password: "correct horse battery" });
  return {
    client,
    origin: url,
    async register({ clientName, redirectUri }) {
      const response = await server.fetch(`${url}/api/oauth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          redirect_uris: [redirectUri],
          ...(clientName === null ? {} : { client_name: clientName }),
        }),
      });
      expect(response.status).toBe(201);
      return ((await response.json()) as { client_id: string }).client_id;
    },
    async finishConnecting(request, verifier, redirectTo) {
      const response = await server.fetch(`${url}/api/oauth/token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: new URL(redirectTo).searchParams.get("code") ?? "",
          code_verifier: verifier,
          redirect_uri: request.redirect_uri,
          client_id: request.client_id,
        }).toString(),
      });
      expect(response.status).toBe(200);
    },
  };
});
