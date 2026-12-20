import {
  connectedAssistantsSchema,
  oauthAuthorizeRequestSchema,
  oauthConsentSchema,
  oauthDecisionSchema,
  redirectHost,
  requestedScope,
} from "@tastik/contracts";
import {
  approveConsent,
  AssistantsError,
  assistantsStatus,
  clientAsking,
  connectedAssistants,
  denyConsent,
  disconnectAssistant,
  mcpResource,
  type ConsentContext,
} from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import { checked, fail, parse } from "../../lists/adapters/local-answers.ts";
import { localOrigin, type Operation } from "../../lists/adapters/local-session.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";
import { localConsentStore } from "./local-store.ts";

export function localAssistants({ world: { tables }, begin, now, newId }: LocalSession) {
  const context: ConsentContext = {
    store: localConsentStore(tables, { now, newId }),
    secrets: { newSecret: newId, hash: async (secret) => secret },
    origin: localOrigin,
    now,
  };

  async function answer<Result>(
    operation: Operation,
    work: (accountId: string) => Promise<Result>,
    signal?: AbortSignal,
  ) {
    const accountId = await begin(operation, signal);
    try {
      return await work(accountId);
    } catch (error) {
      if (error instanceof AssistantsError) fail(assistantsStatus[error.code], error.code);
      throw error;
    }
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
    mcpUrl: mcpResource(localOrigin),
    async oauthConsentDetails(input, signal) {
      const request = parse(oauthAuthorizeRequestSchema, input);
      return answer(
        "oauthConsentDetails",
        async () => {
          const client = await clientAsking(context, request);
          return checked(oauthConsentSchema, {
            clientName: client.name,
            redirectHost: redirectHost(request.redirect_uri),
            requestedScope: requestedScope(request.scope),
          });
        },
        signal,
      );
    },
    async approveOAuthConsent(input, scope) {
      const request = parse(oauthAuthorizeRequestSchema, input);
      return answer("approveOAuthConsent", async (accountId) =>
        checked(oauthDecisionSchema, await approveConsent(context, accountId, request, scope)),
      );
    },
    async denyOAuthConsent(input) {
      const request = parse(oauthAuthorizeRequestSchema, input);
      return answer("denyOAuthConsent", async () =>
        checked(oauthDecisionSchema, await denyConsent(context, request)),
      );
    },
    listAssistants: (signal) =>
      answer(
        "listAssistants",
        async (accountId) =>
          checked(connectedAssistantsSchema, await connectedAssistants(context, accountId)),
        signal,
      ),
    disconnectAssistant: (assistantId) =>
      answer("disconnectAssistant", (accountId) =>
        disconnectAssistant(context, accountId, assistantId),
      ),
  };

  return {
    ...methods,
    registerAssistant({
      clientName,
      redirectUri,
    }: {
      clientName: string | null;
      redirectUri: string;
    }) {
      const id = newId();
      const client = { id, name: clientName, redirectUris: [redirectUri], createdAt: now() };
      tables.oauthClients.set(id, client);
      return id;
    },
  };
}
