import { codeChallenge, randomToken } from "@quintal/auth/testing";
import { beforeEach, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { start, tastikServer, url } from "../../../server-testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";

const callback = "https://assistant.example/callback";
const server = tastikServer();
let client: TastikClient;

beforeEach(async () => {
  server.app.store.subscribeEveryone = false;
  ({ client } = await server.signUp());
});

async function requestFor(clientName: string, redirectUri = callback) {
  const registered = await server.app.fetch(`${url}/api/oauth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ redirect_uris: [redirectUri], client_name: clientName }),
  });
  const { client_id } = (await registered.json()) as { client_id: string };
  const verifier = randomToken();
  const request = {
    response_type: "code" as const,
    client_id,
    redirect_uri: redirectUri,
    code_challenge: await codeChallenge(verifier),
    code_challenge_method: "S256" as const,
    scope: "read write",
    state: "state-1",
    resource: client.mcpUrl,
  };
  return { request, verifier };
}

test("an assistant on the person's computer can answer on any port, and ask with a trailing slash", async () => {
  const { request } = await requestFor("Claude Code", "http://localhost:4100/callback");
  const fromComputer = {
    ...request,
    redirect_uri: "http://localhost:4200/callback",
    resource: `${client.mcpUrl}/`,
  };
  expect(await client.oauthConsentDetails(fromComputer)).toMatchObject({
    clientName: "Claude Code",
  });
  const { redirectTo } = await client.denyOAuthConsent(fromComputer);
  expect(new URL(redirectTo).origin).toBe("http://localhost:4200");
});

test("approving connects the assistant with the chosen access, without a subscription", async () => {
  const { request, verifier } = await requestFor("Claude");
  const { redirectTo } = await client.approveOAuthConsent(request, "read write");
  const answer = new URL(redirectTo);
  expect(`${answer.origin}${answer.pathname}`).toBe(callback);
  expect(answer.searchParams.get("state")).toBe("state-1");
  expect(answer.searchParams.get("iss")).toBe(url);
  const connected = await server.app.fetch(`${url}/api/oauth/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: answer.searchParams.get("code") ?? "",
      code_verifier: verifier,
      redirect_uri: callback,
      client_id: request.client_id,
    }),
  });
  expect(connected.status).toBe(200);
  expect(await client.listAssistants()).toEqual([
    {
      id: expect.any(String),
      clientName: "Claude",
      scope: "read write",
      connectedAt: start,
      lastUsedAt: null,
    },
  ]);
});

test("asks for a sign-in", async () => {
  const { request } = await requestFor("Claude");
  await client.signOut();
  await rejectsWith(client.oauthConsentDetails(request), 401, "not_signed_in");
  await rejectsWith(client.approveOAuthConsent(request, "read"), 401, "not_signed_in");
  await rejectsWith(client.listAssistants(), 401, "not_signed_in");
});
