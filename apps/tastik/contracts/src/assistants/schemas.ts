import { z } from "zod";
import { assistantScopes, pkceText, type AssistantScope } from "./values.pure.ts";

export const assistantConsentRoute = "/connect";

const assistantScopeSchema = z
  .enum(assistantScopes)
  .describe("read lets the assistant read lists; read write also lets it change them.");

export const oauthAuthorizeRequestSchema = z.object({
  response_type: z.literal("code"),
  client_id: z.string().min(1).max(200),
  redirect_uri: z.string().min(1).max(2_000),
  code_challenge: z.string().regex(pkceText),
  code_challenge_method: z.literal("S256"),
  scope: z.string().max(200).optional(),
  state: z.string().max(2_000).optional(),
  resource: z.string().max(2_000).optional(),
});

export const oauthConsentSchema = z.object({
  clientName: z
    .string()
    .nullable()
    .describe("What the assistant calls itself; null when it gave no name."),
  redirectHost: z.string().describe("Where the browser returns after the choice."),
  requestedScope: assistantScopeSchema,
});

export const approveOAuthConsentSchema = z.object({
  request: oauthAuthorizeRequestSchema,
  scope: assistantScopeSchema,
});

export const denyOAuthConsentSchema = z.object({ request: oauthAuthorizeRequestSchema });

export const oauthDecisionSchema = z.object({
  redirectTo: z.url().describe("Open this address to hand the answer back to the assistant."),
});

const connectedAssistantSchema = z.object({
  id: z.uuid(),
  clientName: z.string().nullable(),
  scope: assistantScopeSchema,
  connectedAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
});

export const connectedAssistantsSchema = z.array(connectedAssistantSchema);

export function requestedScope(scope: string | undefined): AssistantScope {
  return scope?.split(" ").includes("write") ? "read write" : "read";
}

export function redirectHost(redirectUri: string) {
  const redirect = new URL(redirectUri);
  return redirect.host || redirect.protocol;
}

export type OAuthAuthorizeRequest = z.input<typeof oauthAuthorizeRequestSchema>;
export type OAuthConsent = z.infer<typeof oauthConsentSchema>;
export type OAuthDecision = z.infer<typeof oauthDecisionSchema>;
export type ConnectedAssistant = z.infer<typeof connectedAssistantSchema>;
