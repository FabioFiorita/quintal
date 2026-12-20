import type { OAuthAuthorizeRequest } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";

export interface AssistantsSetup {
  client: TastikClient;
  origin: string;
  register(input: { clientName: string | null; redirectUri: string }): Promise<string>;
  finishConnecting(
    request: OAuthAuthorizeRequest,
    verifier: string,
    redirectTo: string,
  ): Promise<void>;
}

const start = "2026-01-01T00:00:00.000Z";
const callback = "https://assistant.example/callback";

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

async function pkcePair() {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(48)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

export function testConnectedAssistants(
  name: string,
  signedInWithoutSubscription: (now: () => string) => Promise<AssistantsSetup>,
) {
  describe(name, () => {
    let setup: AssistantsSetup;
    let client: TastikClient;

    beforeEach(async () => {
      setup = await signedInWithoutSubscription(() => start);
      client = setup.client;
    });

    async function requestFor(clientName: string | null = "Claude", scope = "read") {
      const clientId = await setup.register({ clientName, redirectUri: callback });
      const { verifier, challenge } = await pkcePair();
      const request = {
        response_type: "code",
        client_id: clientId,
        redirect_uri: callback,
        code_challenge: challenge,
        code_challenge_method: "S256",
        scope,
        state: "state-1",
        resource: client.mcpUrl,
      } satisfies OAuthAuthorizeRequest;
      return { request, verifier };
    }

    async function connect(scope: "read" | "read write", clientName = "Claude") {
      const { request, verifier } = await requestFor(clientName);
      const { redirectTo } = await client.approveOAuthConsent(request, scope);
      await setup.finishConnecting(request, verifier, redirectTo);
      return redirectTo;
    }

    test("names the address assistants connect to, the one the server accepts", () => {
      expect(client.mcpUrl).toBe(`${setup.origin}/api/mcp`);
    });

    test("the consent screen sees who asks, where the answer goes and what it asked for", async () => {
      const { request } = await requestFor("Claude", "read write");
      expect(await client.oauthConsentDetails(request)).toEqual({
        clientName: "Claude",
        redirectHost: "assistant.example",
        requestedScope: "read write",
      });
      const unnamed = await requestFor(null);
      expect(await client.oauthConsentDetails(unnamed.request)).toMatchObject({
        clientName: null,
        requestedScope: "read",
      });
    });

    test("a request for another address or an unknown assistant is refused", async () => {
      const { request } = await requestFor();
      await rejectsWith(
        client.oauthConsentDetails({ ...request, redirect_uri: "https://evil.example/callback" }),
        400,
        "oauth_request_invalid",
      );
      await rejectsWith(
        client.approveOAuthConsent({ ...request, client_id: "someone-else" }, "read"),
        400,
        "oauth_request_invalid",
      );
      expect(await client.listAssistants()).toEqual([]);
    });

    test("an assistant on the person's computer can answer on any port, and ask with a trailing slash", async () => {
      const { request } = await requestFor();
      const clientId = await setup.register({
        clientName: "Claude Code",
        redirectUri: "http://localhost:4100/callback",
      });
      const fromComputer = {
        ...request,
        client_id: clientId,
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
      const redirectTo = await connect("read write");
      const answer = new URL(redirectTo);
      expect(`${answer.origin}${answer.pathname}`).toBe(callback);
      expect(answer.searchParams.get("state")).toBe("state-1");
      expect(answer.searchParams.get("code")).toBeTruthy();
      expect(answer.searchParams.get("iss")).toBe(setup.origin);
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

    test("disconnecting removes the assistant, once", async () => {
      await connect("read");
      await connect("read write", "Cursor");
      const [cursor, claude] = await client.listAssistants();
      expect([cursor?.clientName, claude?.clientName]).toEqual(["Cursor", "Claude"]);
      await client.disconnectAssistant(claude!.id);
      expect((await client.listAssistants()).map((assistant) => assistant.clientName)).toEqual([
        "Cursor",
      ]);
      await rejectsWith(client.disconnectAssistant(claude!.id), 404, "assistant_not_found");
    });

    test("denying answers access_denied and connects nothing", async () => {
      const { request } = await requestFor();
      const { redirectTo } = await client.denyOAuthConsent(request);
      const answer = new URL(redirectTo);
      expect(answer.searchParams.get("error")).toBe("access_denied");
      expect(answer.searchParams.get("state")).toBe("state-1");
      expect(answer.searchParams.has("code")).toBe(false);
      expect(await client.listAssistants()).toEqual([]);
    });

    test("asks for a sign-in", async () => {
      const { request } = await requestFor();
      await client.signOut();
      await rejectsWith(client.oauthConsentDetails(request), 401, "not_signed_in");
      await rejectsWith(client.approveOAuthConsent(request, "read"), 401, "not_signed_in");
      await rejectsWith(client.listAssistants(), 401, "not_signed_in");
    });
  });
}
