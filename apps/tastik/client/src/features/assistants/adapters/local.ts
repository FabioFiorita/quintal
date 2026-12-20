import {
  connectedAssistantsSchema,
  oauthAuthorizeRequestSchema,
  oauthConsentSchema,
  oauthDecisionSchema,
  redirectHost,
  requestedScope,
  type OAuthAuthorizeRequest,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { checked, fail, parse } from "../../lists/adapters/local-answers.ts";
import { localOrigin, type LocalSession } from "../../lists/adapters/local-session.ts";

const mcpUrl = `${localOrigin}/api/mcp`;

function redirectAnswer(request: OAuthAuthorizeRequest, values: Record<string, string>) {
  const url = new URL(request.redirect_uri);
  for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
  if (request.state !== undefined) url.searchParams.set("state", request.state);
  url.searchParams.set("iss", localOrigin);
  return checked(oauthDecisionSchema, { redirectTo: url.toString() });
}

export function localAssistants({ world, begin, beginRead, now, newId }: LocalSession) {
  const clients = new Map<string, { name: string | null; redirectUri: string }>();

  function knownRequest(input: OAuthAuthorizeRequest) {
    const request = parse(oauthAuthorizeRequestSchema, input);
    const client = clients.get(request.client_id);
    if (
      client?.redirectUri !== request.redirect_uri ||
      (request.resource !== undefined && request.resource !== mcpUrl)
    ) {
      fail(400, "oauth_request_invalid");
    }
    return { request, client };
  }

  const methods: Pick<
    TastikClient,
    | "mcpUrl"
    | "oauthConsentDetails"
    | "approveOAuthConsent"
    | "denyOAuthConsent"
    | "listAssistants"
    | "disconnectAssistant"
  > = {
    mcpUrl,
    async oauthConsentDetails(input, signal) {
      await beginRead("oauthConsentDetails", signal);
      const { request, client } = knownRequest(input);
      return checked(oauthConsentSchema, {
        clientName: client.name,
        redirectHost: redirectHost(request.redirect_uri),
        requestedScope: requestedScope(request.scope),
      });
    },
    async approveOAuthConsent(input, scope) {
      const me = await begin("approveOAuthConsent");
      const { request, client } = knownRequest(input);
      const others = (world.assistants.get(me.id) ?? []).filter(
        (assistant) => assistant.clientId !== request.client_id,
      );
      const connected = {
        id: newId(),
        clientId: request.client_id,
        clientName: client.name,
        scope,
        connectedAt: now(),
        lastUsedAt: null,
      };
      world.assistants.set(me.id, [connected, ...others]);
      return redirectAnswer(request, { code: newId() });
    },
    async denyOAuthConsent(input) {
      await begin("denyOAuthConsent");
      return redirectAnswer(knownRequest(input).request, { error: "access_denied" });
    },
    async listAssistants(signal) {
      const me = await beginRead("listAssistants", signal);
      return checked(
        connectedAssistantsSchema,
        (world.assistants.get(me.id) ?? []).map(({ clientId: _clientId, ...shown }) => shown),
      );
    },
    async disconnectAssistant(assistantId) {
      const me = await begin("disconnectAssistant");
      const connected = world.assistants.get(me.id) ?? [];
      const others = connected.filter((assistant) => assistant.id !== assistantId);
      if (others.length === connected.length) fail(404, "assistant_not_found");
      world.assistants.set(me.id, others);
    },
  };

  return {
    ...methods,
    registerAssistant(input: { clientName: string | null; redirectUri: string }) {
      const clientId = newId();
      clients.set(clientId, { name: input.clientName, redirectUri: input.redirectUri });
      return clientId;
    },
  };
}
