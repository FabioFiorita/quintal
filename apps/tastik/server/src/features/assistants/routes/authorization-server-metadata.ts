import { Hono } from "hono";
import { assistantConsentRoute } from "@tastik/contracts";
import { authorizationServerMetadataPath } from "../domain.ts";
import type { AssistantsEnv } from "./shared.ts";

export const authorizationServerMetadataRoute = new Hono<AssistantsEnv>().get(
  authorizationServerMetadataPath,
  (context) => {
    const { origin } = context.env;
    return context.json({
      issuer: origin,
      authorization_endpoint: `${origin}/app${assistantConsentRoute}`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      scopes_supported: ["read", "write"],
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      token_endpoint_auth_methods_supported: ["none"],
      code_challenge_methods_supported: ["S256"],
      authorization_response_iss_parameter_supported: true,
    });
  },
);
