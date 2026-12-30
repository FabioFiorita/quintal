import { changeOptions, inNoLine } from "@quintal/api/client";
import type { AssistantScope, OAuthAuthorizeRequest } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { connectedAssistantsKey } from "./keys.ts";

export interface ApproveOAuthConsentVariables {
  request: OAuthAuthorizeRequest;
  scope: AssistantScope;
}

function approveOAuthConsentMutationOptions(client: TastikClient) {
  return changeOptions({
    ...inNoLine,
    mutationFn: ({ request, scope }: ApproveOAuthConsentVariables) =>
      client.approveOAuthConsent(request, scope),
    onSuccess: (_decision, _variables, _result, { client: queryClient }) =>
      queryClient.invalidateQueries({ queryKey: connectedAssistantsKey }),
  });
}

export const useApproveOAuthConsent = tastik.change(approveOAuthConsentMutationOptions);
