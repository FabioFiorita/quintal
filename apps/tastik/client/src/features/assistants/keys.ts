import { inNoLine } from "@quintal/api/client";
import type { OAuthAuthorizeRequest } from "@tastik/contracts";

export const connectedAssistantsKey = ["tastik", "assistants"] as const;

export const assistantsChange = {
  mutationKey: ["tastik", "assistants-change"],
  ...inNoLine,
} as const;

export function oauthConsentKey(request: OAuthAuthorizeRequest) {
  return ["tastik", "oauth-consent", request] as const;
}
